import { createHash, randomInt } from "node:crypto";
import { isLocale } from "@/i18n";
import { getAreaMessages } from "@/i18n/area";
import { clientIp } from "@/lib/area/auth";
import { cleanText, clientContext } from "@/lib/area/client-request";
import { generateContractPdf } from "@/lib/area/contract-pdf";
import {
  addEvent,
  checkContractCode,
  consumeContractCodes,
  devDataDir,
  failContractCodes,
  recentContractCodeCount,
  recentEventCount,
  saveContractCode,
} from "@/lib/area/db";
import { dateTime, fill } from "@/lib/area/format";
import { notifyOwner, sendClientMail } from "@/lib/area/notify";
import { contractRates } from "@/lib/area/quote";
import { todayInRome } from "@/lib/area/state";
import type { AreaContractSignerRecord, AreaContractSigned } from "@/lib/area/types";

/**
 * Contratto compilabile e firmabile direttamente nella pagina del cliente.
 *
 * Due passaggi:
 * 1. `action: "send_code"` — invia un codice numerico di 6 cifre (valido 15
 *    minuti) a ciascuna email indicata dai firmatari; in database si salva
 *    solo l'impronta SHA-256 del codice.
 * 2. `action: "sign"` — verifica i codici OTP, i dati dei firmatari, le
 *    spunte obbligatorie e le firme disegnate; salva il record JSON canonico
 *    con impronta SHA-256 in `area_events`, genera il PDF firmato definitivo
 *    e lo manda via email ai firmatari (e in BCC a Mauro).
 */

type Ctx = { params: Promise<{ token: string }> };

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const CODE_TTL_MINUTES = 15;
const MAX_SIG_LENGTH = 85_000; // PNG data URL leggero (< ~60 KB binari)
// Due firme disegnate più i dati: il limite normale delle azioni (20.000
// caratteri) rifiuterebbe una firma vera, che pesa più di una riga di prova.
const MAX_CONTRACT_BODY_CHARS = 2 * MAX_SIG_LENGTH + 10_000;

function bad(error: string, status = 400) {
  return Response.json({ error }, { status });
}

function sha(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function codeHash(jobCode: string, version: string, email: string, code: string): string {
  const secret = process.env.AREA_SYNC_SECRET || "local-dev-otp";
  return sha(`${secret}|${jobCode}|${version}|${email.toLowerCase()}|${code.trim()}`);
}

function cleanSignaturePng(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const s = value.trim();
  if (!s.startsWith("data:image/png;base64,") || s.length > MAX_SIG_LENGTH) return undefined;
  return s;
}

export async function POST(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const c = await clientContext(req, token, MAX_CONTRACT_BODY_CHARS);
  if (c instanceof Response) return c;

  const s = c.job.snapshot;
  const contract = s.contract;
  if (!contract) return bad("not-open", 409);

  if (c.view.contract.status === "signed") return bad("already", 409);
  if (c.view.contract.status !== "open") return bad("not-open", 409);

  const action = cleanText(c.body.action, 20);
  const version = cleanText(c.body.version, 40);
  if (version !== contract.version) return bad("stale", 409);

  const locale = isLocale(String(c.body.locale)) ? String(c.body.locale) : c.job.lang;
  const t = getAreaMessages(locale).contract;

  // ── 1. Invio codice di verifica via email (OTP) ────────────────────────────
  if (action === "send_code") {
    const rawEmails = Array.isArray(c.body.emails) ? c.body.emails : [];
    const emails = [
      ...new Set(
        rawEmails
          .slice(0, contract.signersCount)
          .map((e) => cleanText(e, 160).toLowerCase())
          .filter(Boolean)
      ),
    ];
    if (emails.length === 0 || emails.some((e) => !EMAIL.test(e))) return bad("bad-email");
    if (c.preview) return Response.json({ ok: true, preview: true });

    if ((await recentContractCodeCount(s.jobCode, 60)) >= 8) {
      return bad("too-many", 429);
    }

    const devCodes: Record<string, string> = {};
    const localNoSmtp = Boolean(devDataDir() && !process.env.SMTP_HOST);
    let anySent = false;

    for (const email of emails) {
      const code = String(randomInt(100000, 1000000));
      await saveContractCode({
        jobCode: s.jobCode,
        contractVersion: contract.version,
        email,
        codeHash: codeHash(s.jobCode, contract.version, email, code),
        ttlMinutes: CODE_TTL_MINUTES,
      });

      const sent = await sendClientMail(
        email,
        fill(t.otpMailSubject, { code, title: s.title }),
        [
          fill(t.otpMailBody, { code, minutes: CODE_TTL_MINUTES, title: s.title }),
          "",
          `${s.title} (${s.jobCode})`,
          "",
          s.contact.name,
        ],
        { bccOwner: false }
      );
      if (sent) anySent = true;
      if (localNoSmtp) devCodes[email] = code;
    }

    if (!anySent && !localNoSmtp) return bad("mail-unavailable", 503);
    return Response.json({
      ok: true,
      emails,
      ...(localNoSmtp ? { devCodes } : {}),
    });
  }

  if (action !== "sign") return bad("bad-action");

  // ── 2. Firma definitiva del contratto ──────────────────────────────────────
  const rawSigners = Array.isArray(c.body.signers) ? c.body.signers : [];
  if (rawSigners.length !== contract.signersCount) return bad("bad-signers");

  const signers: AreaContractSignerRecord[] = [];
  const rawCodes: string[] = [];

  for (let i = 0; i < contract.signersCount; i++) {
    const item = rawSigners[i] && typeof rawSigners[i] === "object" ? (rawSigners[i] as Record<string, unknown>) : {};
    const fullName = cleanText(item.fullName, 120);
    const email = cleanText(item.email, 160).toLowerCase();
    const address = cleanText(item.address, 240);
    const taxCode = cleanText(item.taxCode, 60).toUpperCase();
    const code = cleanText(item.code, 12).replace(/\s+/g, "");
    const signaturePng = cleanSignaturePng(item.signaturePng);

    if (fullName.length < 2) return bad("bad-name");
    if (!EMAIL.test(email)) return bad("bad-email");
    if (address.length < 4) return bad("bad-address");
    if (taxCode.length < 5) return bad("bad-taxcode");
    if (!signaturePng) return bad("bad-signature");

    signers.push({
      role: contract.signerRoles[i] || `Firmatario ${i + 1}`,
      fullName,
      email,
      address,
      taxCode,
      otpVerified: true,
      signaturePng,
    });
    rawCodes.push(code);
  }

  // Proposta scelta (se il contratto prevede proposte alternative).
  let choiceId: string | undefined;
  let choiceLabel: string | undefined;
  let choicePrice: number | undefined;
  if (contract.choices && contract.choices.length > 0) {
    const pickedId = cleanText(c.body.choiceId, 80);
    const found = contract.choices.find((ch) => ch.id === pickedId);
    if (!found) return bad("bad-choice");
    choiceId = found.id;
    choiceLabel = found.label;
    choicePrice = found.price;
  }

  // Scelte pubblicazione social/portfolio (sempre facoltative, valgono solo se selezionate).
  const portfolioInput =
    c.body.portfolio && typeof c.body.portfolio === "object"
      ? (c.body.portfolio as Record<string, unknown>)
      : {};
  const allowedChannels = new Set((contract.portfolio?.channels ?? []).map((ch) => ch.id));
  const channels = Array.isArray(portfolioInput.channels)
    ? [...new Set(portfolioInput.channels.map((x) => cleanText(x, 60)).filter((id) => allowedChannels.has(id)))]
    : [];
  const conditions: Record<string, string | boolean> = {};
  const condInput =
    portfolioInput.conditions && typeof portfolioInput.conditions === "object"
      ? (portfolioInput.conditions as Record<string, unknown>)
      : {};
  for (const cond of contract.portfolio?.conditions ?? []) {
    const v = condInput[cond.id];
    if (cond.kind === "toggle") {
      if (v === true) conditions[cond.id] = true;
    } else if (typeof v === "string" && v.trim()) {
      conditions[cond.id] = cleanText(v, 240);
    }
  }

  // Dichiarazione di firma + approvazione specifica artt. 1341-1342 c.c.
  if (c.body.declarationAccepted !== true) return bad("checks");
  const needsSpecific = Boolean(contract.specificClauses?.trim());
  if (needsSpecific && c.body.specificClausesApproved !== true) return bad("checks");

  if (c.preview) return Response.json({ ok: true, preview: true });
  if ((await recentEventCount(s.jobCode, ["contract_signed"], 60)) >= 3) return bad("too-many", 429);

  // Verifica dei codici OTP (se entrambi i firmatari condividono la stessa email,
  // basta il codice inserito sul primo firmatario o su entrambi).
  const codeIds: string[] = [];
  const verifiedEmails = new Map<string, string>();
  for (let i = 0; i < signers.length; i++) {
    const email = signers[i].email;
    const code = rawCodes[i] || (verifiedEmails.has(email) ? verifiedEmails.get(email)! : "");
    if (!/^\d{6}$/.test(code)) return bad("bad-code");
    if (verifiedEmails.has(email)) {
      if (verifiedEmails.get(email) !== code) return bad("bad-code");
      continue;
    }
    const id = await checkContractCode({
      jobCode: s.jobCode,
      contractVersion: contract.version,
      email,
      codeHash: codeHash(s.jobCode, contract.version, email, code),
    });
    if (!id) {
      await failContractCodes({ jobCode: s.jobCode, contractVersion: contract.version, email });
      return bad("bad-code");
    }
    verifiedEmails.set(email, code);
    codeIds.push(id);
  }
  await consumeContractCodes(s.jobCode, codeIds);

  const ip = clientIp(req);
  const signedAt = new Date().toISOString();

  // Rate che nascono con la firma, per la proposta scelta. Si scrivono nella
  // copia firmata: FlowDesk registra queste, e la pagina le mostra da subito.
  const rates = contractRates(contract.plan, choiceId ?? "", todayInRome(new Date(signedAt)));
  const ratesTotal = rates.reduce((sum, r) => sum + Math.round(r.amount * 100), 0) / 100;
  const total = typeof choicePrice === "number" ? choicePrice : rates.length > 0 ? ratesTotal : undefined;

  // Copia canonica immutabile di tutto ciò che è stato firmato.
  const recordCore = {
    v: 1,
    jobCode: s.jobCode,
    title: contract.title,
    version: contract.version,
    at: signedAt,
    locale,
    choiceId,
    choiceLabel,
    choicePrice,
    // Senza schema di rate queste due chiavi non compaiono nella copia.
    rates: rates.length > 0 ? rates : undefined,
    total,
    signers,
    portfolio: { channels, conditions },
    specificClauses: contract.specificClauses ?? "",
    specificClausesApproved: needsSpecific ? true : false,
    declarationAccepted: true,
    bodyHash: sha(contract.bodyMarkdown),
    ip,
    userAgent: (req.headers.get("user-agent") ?? "").slice(0, 300),
  };
  const recordJson = JSON.stringify(recordCore);
  const recordHash = sha(recordJson);

  const signedView: AreaContractSigned = {
    at: signedAt,
    version: contract.version,
    recordHash,
    choiceId,
    choiceLabel,
    choicePrice,
    signers,
    portfolio: { channels, conditions },
    specificClausesApproved: recordCore.specificClausesApproved,
    declarationAccepted: true,
    rates: recordCore.rates,
    total,
    ip,
  };

  const event = await addEvent(s.jobCode, "contract_signed", {
    version: contract.version,
    names: signers.map((x) => x.fullName),
    emails: signers.map((x) => x.email),
    choiceId,
    choiceLabel,
    choicePrice,
    ip,
    recordJson,
    recordHash,
  });

  // Genera il PDF definitivo firmato e lo allega all'email di conferma.
  let pdfBuffer: Buffer | null = null;
  try {
    pdfBuffer = Buffer.from(await generateContractPdf(s, contract, signedView, locale));
  } catch (err) {
    console.error("contract pdf failed:", err);
  }

  const recipientEmails = [...new Set(signers.map((x) => x.email))];
  const namesLine = signers.map((x) => x.fullName).join(" & ");
  const filename = `Contratto_${s.jobCode}_firmato.pdf`;

  const mailSent = await sendClientMail(
    recipientEmails,
    fill(t.confirmMailSubject, { title: s.title, code: s.jobCode }),
    [
      fill(t.confirmMailHello, { names: namesLine }),
      "",
      fill(t.confirmMailBody, { date: dateTime(signedAt, locale), title: s.title }),
      ...(choiceLabel ? ["", `${t.chosenProposal}: ${choiceLabel}`] : []),
      "",
      `${t.hashLabel}: ${recordHash}`,
      "",
      t.confirmMailOutro,
      "",
      s.contact.name,
    ],
    {
      attachments: pdfBuffer
        ? [{ filename, content: pdfBuffer, contentType: "application/pdf" }]
        : undefined,
    }
  );
  await addEvent(s.jobCode, "contract_confirmation_sent", { signEventId: event.id, sent: mailSent });

  await notifyOwner(`Contratto firmato — ${s.title}`, [
    `${namesLine} ha firmato online il contratto di «${s.title}» (${s.jobCode}).`,
    ...(choiceLabel ? [`Proposta scelta: ${choiceLabel}`] : []),
    ...(rates.length > 0
      ? [`Rate nate con la firma: ${rates.map((r) => `${r.label} ${r.amount.toFixed(2)} ${s.currency}`).join(" · ")}`]
      : []),
    `Email verificate: ${recipientEmails.join(", ")}`,
    `Pubblicazione social: ${channels.length > 0 ? channels.join(", ") : "nessuna autorizzazione"}`,
    `Impronta SHA-256: ${recordHash}`,
    "",
    mailSent
      ? "Il cliente ha ricevuto il PDF firmato via email (tu sei in copia nascosta)."
      : "ATTENZIONE: l'email con il PDF firmato NON è partita. Scarica il PDF dalla pagina e mandaglielo tu.",
  ]);

  return Response.json({
    ok: true,
    hash: recordHash,
    emailSent: mailSent,
    // Le rate appena nate dalla firma sono già sulla pagina, nella sezione dei pagamenti.
    linkToPayment: Boolean(contract.linkToPayment && (c.view.rates.length > 0 || rates.length > 0)),
  });
}
