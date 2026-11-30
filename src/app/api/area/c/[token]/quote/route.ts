import { createHash } from "node:crypto";
import { isLocale } from "@/i18n";
import { getAreaMessages } from "@/i18n/area";
import { clientIp } from "@/lib/area/auth";
import { cleanText, clientContext } from "@/lib/area/client-request";
import { addEvent, recentEventCount } from "@/lib/area/db";
import { dateTime, fill, longDate, money } from "@/lib/area/format";
import { notifyOwner, sendClientMail } from "@/lib/area/notify";
import { planRates, requiredChecks, resolveSelection, type QuoteSelection } from "@/lib/area/quote";
import { todayInRome } from "@/lib/area/state";

/**
 * Il cliente accetta il preventivo dalla sua pagina, oppure scrive una domanda.
 *
 * L'accettazione si può fare solo se Mauro l'ha accesa sul lavoro in FlowDesk.
 * Qui i conti si rifanno da capo sulla copia del preventivo (di quello che
 * manda il browser si usano solo le scelte), poi si scrive nel registro la
 * copia esatta di ciò che è stato accettato: voci, totale, rate, testi delle
 * condizioni, spunte, nome, data e ora. Quella copia ha un'impronta, la stessa
 * che il cliente riceve per email e che FlowDesk conserva.
 *
 * Da quel momento la pagina mostra le rate e si può versare subito la prima,
 * anche se FlowDesk è spento: le registrerà al primo collegamento.
 */

type Ctx = { params: Promise<{ token: string }> };

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;

function bad(error: string, status = 400) {
  return Response.json({ error }, { status });
}

function selectionFrom(value: unknown): QuoteSelection {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const addons = Array.isArray(raw.addons)
    ? raw.addons.filter((n): n is number => Number.isInteger(n)).slice(0, 200)
    : [];
  const groups: QuoteSelection["groups"] = {};
  if (raw.groups && typeof raw.groups === "object") {
    for (const [name, pick] of Object.entries(raw.groups as Record<string, unknown>).slice(0, 50)) {
      groups[name] = pick === null ? null : Number.isInteger(pick) ? (pick as number) : undefined;
    }
  }
  return { addons, groups };
}

export async function POST(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const c = await clientContext(req, token);
  if (c instanceof Response) return c;

  const s = c.job.snapshot;
  const quote = s.quote;
  const accept = quote?.accept;
  if (!quote || !accept) return bad("not-open", 409);

  const action = cleanText(c.body.action, 20);
  const name = cleanText(c.body.name, 80);
  const ip = clientIp(req);

  // ── Domanda o richiesta di modifica ────────────────────────────────────────
  if (action === "question") {
    const text = cleanText(c.body.text, 2000);
    if (name.length < 2) return bad("bad-name");
    if (text.length < 2) return bad("bad-text");
    if (c.preview) return Response.json({ ok: true, preview: true });
    if ((await recentEventCount(s.jobCode, ["quote_change_requested"], 60)) >= 6) {
      return bad("too-many", 429);
    }
    await addEvent(s.jobCode, "quote_change_requested", { name, text, ip });
    await notifyOwner(`Domanda sul preventivo — ${s.title}`, [
      `${name} ha scritto dalla pagina del preventivo «${s.title}» (${s.jobCode}):`,
      "",
      text,
    ]);
    return Response.json({ ok: true });
  }

  if (action !== "accept") return bad("bad-action");

  // ── Accettazione ───────────────────────────────────────────────────────────
  const status = c.view.quote.status;
  if (status === "accepted") return bad("already", 409);
  if (status === "expired") return bad("expired", 409);
  if (status !== "open") return bad("not-open", 409);
  // Il cliente deve avere davanti proprio questa versione del preventivo.
  if (cleanText(c.body.version, 40) !== accept.version) return bad("stale", 409);

  const email = cleanText(c.body.email, 160).toLowerCase();
  if (name.length < 2) return bad("bad-name");
  if (!EMAIL.test(email)) return bad("bad-email");

  const resolved = resolveSelection(quote.items, selectionFrom(c.body.selection));
  if (!resolved.ok) return bad("bad-selection");
  if (resolved.total <= 0) return bad("bad-selection");

  const ticked = c.body.checks && typeof c.body.checks === "object"
    ? (c.body.checks as Record<string, unknown>)
    : {};
  const required = requiredChecks(accept);
  if (required.some((key) => ticked[key] !== true)) return bad("checks");

  if (c.preview) return Response.json({ ok: true, preview: true });
  if ((await recentEventCount(s.jobCode, ["quote_accepted"], 60)) >= 3) return bad("too-many", 429);

  const acceptedAt = new Date().toISOString();
  const rates = planRates(accept.plan, quote.items, resolved.indexes, todayInRome());
  const checks = {
    ...Object.fromEntries(required.map((key) => [key, true])),
    // Facoltative: valgono solo se il cliente le ha spuntate lui.
    ...(accept.clientType === "consumer" && required.includes("withdrawal")
      ? { startNow: ticked.startNow === true }
      : {}),
    ...(accept.askPortfolio ? { portfolio: ticked.portfolio === true } : {}),
  } as Record<string, boolean>;
  const locale = isLocale(String(c.body.locale)) ? String(c.body.locale) : c.job.lang;

  // La copia di ciò che è stato accettato. Viaggia come testo, così la sua
  // impronta resta la stessa ovunque venga conservata.
  const record = {
    v: 1,
    jobCode: s.jobCode,
    title: s.title,
    client: s.client.name,
    version: accept.version,
    acceptedAt,
    name,
    email,
    clientType: accept.clientType,
    locale,
    items: resolved.indexes.map((index) => ({ index, ...quote.items[index] })),
    total: resolved.total,
    currency: s.currency,
    priceNote: accept.priceNote ?? "",
    rates,
    jobTerms: quote.terms ?? "",
    documents: accept.documents,
    businessClauses: accept.businessClauses ?? "",
    checks,
    ip,
    userAgent: (req.headers.get("user-agent") ?? "").slice(0, 300),
  };
  const recordJson = JSON.stringify(record);
  const recordHash = createHash("sha256").update(recordJson).digest("hex");

  const event = await addEvent(s.jobCode, "quote_accepted", {
    name,
    email,
    ip,
    version: accept.version,
    total: resolved.total,
    currency: s.currency,
    recordJson,
    recordHash,
  });

  // Conferma al cliente con tutto dentro (supporto durevole), nella lingua
  // della pagina. I testi legali restano in italiano.
  const t = getAreaMessages(locale).quote;
  const cash = (amount: number) => money(amount, s.currency, locale);
  const dueText = (r: (typeof rates)[number]) =>
    r.due === "delivery"
      ? t.dueDelivery
      : r.due === "start" || !r.dueDate
        ? t.dueStart
      : fill(t.dueDate, { date: longDate(r.dueDate, locale) });
  const docTitle = { terms: t.docTerms, withdrawal: t.docWithdrawal, privacy: t.docPrivacy };
  const checkText: Record<string, string> = {
    terms: t.checkTerms,
    privacy: t.checkPrivacy,
    withdrawal: t.checkWithdrawal,
    startNow: t.checkStartNow,
    clauses: fill(t.checkClauses, { clauses: accept.businessClauses ?? "" }),
    portfolio: t.checkPortfolio,
  };
  const line = "—".repeat(30);
  const sent = await sendClientMail(
    email,
    fill(t.mail.subject, { title: s.title, code: s.jobCode }),
    [
      fill(t.mail.hello, { name }),
      "",
      fill(t.mail.intro, { date: dateTime(acceptedAt, locale) }),
      "",
      `${s.title} (${s.jobCode}) — ${s.client.name}`,
      "",
      `${t.mail.items}:`,
      ...record.items.map((it) => `- ${it.name}: ${cash(it.subtotal)}`),
      "",
      `${t.mail.total}: ${cash(resolved.total)}${accept.priceNote ? ` (${accept.priceNote})` : ""}`,
      "",
      `${t.mail.rates}:`,
      ...rates.map((r) => `- ${r.label}: ${cash(r.amount)}, ${dueText(r)}`),
      "",
      `${t.mail.checks}:`,
      ...Object.entries(checks).filter(([, on]) => on).map(([key]) => `- ${checkText[key] ?? key}`),
      "",
      `${t.mail.hash}: ${recordHash}`,
      "",
      t.mail.outro,
      "",
      s.contact.name,
      "",
      line,
      `${t.mail.docs}${locale === "it" ? "" : ` — ${t.legalLanguage}`}`,
      line,
      ...(quote.terms ? ["", t.jobTerms.toUpperCase(), "", quote.terms] : []),
      ...accept.documents.flatMap((doc) => [
        "",
        `${docTitle[doc.id].toUpperCase()} — ${fill(t.docVersion, { n: doc.version })}`,
        "",
        doc.text,
      ]),
    ]
  );
  await addEvent(s.jobCode, "quote_confirmation_sent", { acceptEventId: event.id, sent });

  await notifyOwner(`Preventivo accettato — ${s.title}`, [
    `${name} (${email}) ha accettato il preventivo «${s.title}» (${s.jobCode}).`,
    "",
    ...record.items.map((it) => `- ${it.name}: ${it.subtotal.toFixed(2)} ${s.currency}`),
    `Totale: ${resolved.total.toFixed(2)} ${s.currency}`,
    "",
    ...rates.map((r) => `${r.label}: ${r.amount.toFixed(2)} ${s.currency}${r.dueDate ? ` entro il ${r.dueDate}` : " alla consegna"}`),
    "",
    sent
      ? "Il cliente ha ricevuto la conferma per email (tu sei in copia nascosta)."
      : "ATTENZIONE: l'email di conferma al cliente NON è partita. Mandagliela tu.",
    "Apri FlowDesk: il preventivo diventa un lavoro e le rate si creano da sole.",
  ]);

  return Response.json({ ok: true, hash: recordHash, emailSent: sent });
}
