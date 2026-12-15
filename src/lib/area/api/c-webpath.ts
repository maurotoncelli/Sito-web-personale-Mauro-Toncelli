import { clientIp } from "@/lib/area/auth";
import { cleanText, clientContext } from "@/lib/area/client-request";
import { addEvent, recentEventCount } from "@/lib/area/db";
import { notifyOwner } from "@/lib/area/notify";
import { todayInRome } from "@/lib/area/state";
import type { AreaEventType, WebRequestKind } from "@/lib/area/types";

/**
 * Azioni del cliente sul percorso siti web: richieste tipizzate, approvazioni
 * layout/testi, conferma revisione, accettazione/rifiuto extra. Ogni azione
 * diventa un evento che FlowDesk applica al webPath e rimanda online.
 */

type Ctx = { params: Promise<{ token: string }> };

const ACTIONS = [
  "request",
  "approve-layout",
  "approve-texts",
  "confirm-revision",
  "accept-extra",
  "reject-extra",
] as const;
type Action = (typeof ACTIONS)[number];

const REQUEST_KINDS: WebRequestKind[] = ["included", "extra", "issue", "general"];

function requestKindOf(raw: unknown): WebRequestKind | null {
  const k = cleanText(raw, 20) as WebRequestKind;
  return REQUEST_KINDS.includes(k) ? k : null;
}

function canSubmitIncluded(path: { revisions: { included: number; used: number; textsApprovedAt?: string } }): boolean {
  return path.revisions.included - path.revisions.used > 0 && !path.revisions.textsApprovedAt;
}

export async function POST(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const c = await clientContext(req, token);
  if (c instanceof Response) return c;

  const path = c.view.webPath;
  if (!path) return Response.json({ error: "no-path" }, { status: 400 });

  const action = cleanText(c.body.action, 40) as Action;
  if (!ACTIONS.includes(action)) return Response.json({ error: "bad-action" }, { status: 400 });

  const name = cleanText(c.body.name, 80);
  if (name.length < 2) return Response.json({ error: "name-required" }, { status: 400 });

  const s = c.job.snapshot;
  if (action === "request") {
    const text = cleanText(c.body.text, 2001);
    if (text.length < 2 || text.length > 2000) {
      return Response.json({ error: "bad-text" }, { status: 400 });
    }
    const requestKind = requestKindOf(c.body.requestKind) || "general";
    if (requestKind === "included" && !canSubmitIncluded(path)) {
      return Response.json({ error: "no-included" }, { status: 400 });
    }
    if (c.preview) return Response.json({ ok: true, preview: true, requestKind });
    if ((await recentEventCount(s.jobCode, ["web_request_submitted"], 60)) >= 6) {
      return Response.json({ error: "too-many" }, { status: 429 });
    }
    const event = await addEvent(s.jobCode, "web_request_submitted", {
      name,
      text,
      requestKind,
      ip: clientIp(req),
    });
    const subject =
      requestKind === "included"
        ? `Revisione inclusa — ${s.title}`
        : requestKind === "extra"
          ? `Revisione aggiuntiva — ${s.title}`
          : requestKind === "issue"
            ? `Problema segnalato — ${s.title}`
            : `Richiesta sul sito — ${s.title}`;
    await notifyOwner(subject, [
      `${name} dall’Area Clienti, progetto ${s.jobCode} (${requestKind}):`,
      "",
      text,
    ]);
    return Response.json({ ok: true, at: event.createdAt, requestKind });
  }

  if (c.preview) return Response.json({ ok: true, preview: true });

  const types: AreaEventType[] = [
    "web_layout_approved",
    "web_texts_approved",
    "web_extra_responded",
    "web_revision_confirmed",
  ];
  if ((await recentEventCount(c.job.jobCode, types, 60)) >= 40) {
    return Response.json({ error: "too-many" }, { status: 429 });
  }

  const ip = clientIp(req);
  const day = todayInRome();

  if (action === "approve-layout") {
    if (path.revisions.layoutApprovedAt) return Response.json({ ok: true, already: true });
    const event = await addEvent(s.jobCode, "web_layout_approved", { name, ip, at: day });
    await notifyOwner(`Layout approvato — ${s.title}`, [
      `${name} ha approvato il layout del sito dall'Area Clienti.`,
      "",
      `Lavoro: ${s.title} (${s.jobCode})`,
      path.revisions.layoutUrl ? `Anteprima: ${path.revisions.layoutUrl}` : "",
    ].filter(Boolean));
    return Response.json({ ok: true, at: event.createdAt, name });
  }

  if (action === "approve-texts") {
    if (path.revisions.textsApprovedAt) return Response.json({ ok: true, already: true });
    const event = await addEvent(s.jobCode, "web_texts_approved", { name, ip, at: day });
    await notifyOwner(`Testi approvati — ${s.title}`, [
      `${name} ha approvato i testi definitivi del sito dall'Area Clienti.`,
      "",
      `Lavoro: ${s.title} (${s.jobCode})`,
      `Da ora le modifiche richieste a te partono da ${path.revisions.extraFrom} ${s.currency}.`,
    ]);
    return Response.json({ ok: true, at: event.createdAt, name });
  }

  if (action === "confirm-revision") {
    const roundId = cleanText(c.body.roundId, 40);
    const round = (path.revisions.rounds ?? []).find((r) => r.id === roundId);
    if (round?.status === "confirmed") return Response.json({ ok: true, already: true });
    if (!round || round.status !== "proposed") {
      return Response.json({ error: "bad-round" }, { status: 400 });
    }
    const event = await addEvent(s.jobCode, "web_revision_confirmed", {
      roundId: round.id,
      n: round.n,
      name,
      ip,
      at: day,
    });
    await notifyOwner(`Revisione ${round.n} confermata — ${s.title}`, [
      `${name} ha confermato le modifiche della revisione ${round.n} dall'Area Clienti.`,
      "",
      `Lavoro: ${s.title} (${s.jobCode})`,
      "",
      "Riepilogo:",
      round.summary,
    ]);
    return Response.json({ ok: true, at: event.createdAt, name, roundId: round.id });
  }

  const extraId = cleanText(c.body.extraId, 40);
  const extra = path.extras.find((e) => e.id === extraId);
  if (!extra || extra.status !== "proposed") {
    return Response.json({ error: "bad-extra" }, { status: 400 });
  }
  const status = action === "accept-extra" ? "accepted" : "rejected";
  const event = await addEvent(s.jobCode, "web_extra_responded", {
    extraId: extra.id,
    status,
    title: extra.title,
    amount: extra.amount,
    name,
    ip,
    at: day,
  });
  await notifyOwner(
    status === "accepted"
      ? extra.kind === "revision"
        ? `Revisione aggiuntiva accettata — ${s.title}`
        : `Extra accettato — ${s.title}`
      : extra.kind === "revision"
        ? `Revisione aggiuntiva rifiutata — ${s.title}`
        : `Extra rifiutato — ${s.title}`,
    [
      `${name} ha ${status === "accepted" ? "accettato" : "rifiutato"} ${
        extra.kind === "revision" ? "la revisione aggiuntiva" : "la modifica extra"
      } dall'Area Clienti.`,
      "",
      `Lavoro: ${s.title} (${s.jobCode})`,
      `Modifica: ${extra.title}`,
      `Importo: ${extra.amount} ${s.currency}`,
    ],
  );
  return Response.json({ ok: true, at: event.createdAt, name, status });
}
