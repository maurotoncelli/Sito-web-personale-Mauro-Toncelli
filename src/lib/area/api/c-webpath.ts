import { clientIp } from "@/lib/area/auth";
import { cleanText, clientContext } from "@/lib/area/client-request";
import { addEvent, recentEventCount } from "@/lib/area/db";
import { notifyOwner } from "@/lib/area/notify";
import type { AreaEventType } from "@/lib/area/types";

/**
 * Azioni del cliente sul percorso siti web: approva layout, approva testi,
 * conferma una revisione, accetta o rifiuta una modifica extra. Ogni azione
 * diventa un evento che FlowDesk applica al webPath e rimanda online.
 * Le conferme passano solo da questa Area Clienti (niente bypass esterni).
 */

type Ctx = { params: Promise<{ token: string }> };

const ACTIONS = [
  "approve-layout",
  "approve-texts",
  "confirm-revision",
  "accept-extra",
  "reject-extra",
] as const;
type Action = (typeof ACTIONS)[number];

export async function POST(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const c = await clientContext(req, token);
  if (c instanceof Response) return c;

  const path = c.job.snapshot.webPath;
  if (!path) return Response.json({ error: "no-path" }, { status: 400 });

  const action = cleanText(c.body.action, 40) as Action;
  if (!ACTIONS.includes(action)) return Response.json({ error: "bad-action" }, { status: 400 });

  const name = cleanText(c.body.name, 80);
  if (name.length < 2) return Response.json({ error: "name-required" }, { status: 400 });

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

  const s = c.job.snapshot;
  const ip = clientIp(req);
  const day = new Date().toISOString().slice(0, 10);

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
    status === "accepted" ? `Extra accettato — ${s.title}` : `Extra rifiutato — ${s.title}`,
    [
      `${name} ha ${status === "accepted" ? "accettato" : "rifiutato"} la modifica extra dall'Area Clienti.`,
      "",
      `Lavoro: ${s.title} (${s.jobCode})`,
      `Modifica: ${extra.title}`,
      `Importo: ${extra.amount} ${s.currency}`,
    ],
  );
  return Response.json({ ok: true, at: event.createdAt, name, status });
}
