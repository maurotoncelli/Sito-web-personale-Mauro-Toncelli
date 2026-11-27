import { clientIp } from "@/lib/area/auth";
import { cleanText, clientContext } from "@/lib/area/client-request";
import { addEvent, recentEventCount } from "@/lib/area/db";
import { notifyOwner } from "@/lib/area/notify";

/**
 * Brief e decisioni: il cliente conferma di aver letto un punto, oppure lascia
 * un'osservazione. La conferma registra nome, data, indirizzo IP e l'impronta
 * del testo confermato: se il testo cambia, quella conferma non vale più.
 */

type Ctx = { params: Promise<{ token: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const c = await clientContext(req, token);
  if (c instanceof Response) return c;

  const note = c.view.notes.find((n) => n.id === cleanText(c.body.noteId, 40));
  if (!note) return Response.json({ error: "bad-note" }, { status: 400 });
  const name = cleanText(c.body.name, 80);
  if (name.length < 2) return Response.json({ error: "name-required" }, { status: 400 });
  const s = c.job.snapshot;
  const label = note.title || note.text.slice(0, 60);

  if (c.body.action === "ack") {
    if (!note.needsAck) return Response.json({ error: "bad-note" }, { status: 400 });
    if (note.acknowledgedAt) return Response.json({ ok: true, already: true });
    if (c.preview) return Response.json({ ok: true, preview: true });
    if ((await recentEventCount(c.job.jobCode, ["note_acknowledged"], 60)) >= 40) {
      return Response.json({ error: "too-many" }, { status: 429 });
    }
    const event = await addEvent(c.job.jobCode, "note_acknowledged", {
      noteId: note.id,
      hash: note.hash,
      name,
      ip: clientIp(req),
      userAgent: (req.headers.get("user-agent") ?? "").slice(0, 200),
    });
    await notifyOwner(`Confermato «${label}» — ${s.title}`, [
      `${name} ha confermato di aver letto e di essere d'accordo.`,
      "",
      `Lavoro: ${s.title} (${s.jobCode})`,
      `Punto: ${label}`,
      "",
      note.text,
    ]);
    return Response.json({ ok: true, at: event.createdAt, name });
  }

  if (c.body.action === "comment") {
    const text = cleanText(c.body.text, 2000);
    if (text.length < 2) return Response.json({ error: "text-required" }, { status: 400 });
    if (c.preview) return Response.json({ ok: true, preview: true });
    if ((await recentEventCount(c.job.jobCode, ["note_comment"], 60)) >= 12) {
      return Response.json({ error: "too-many" }, { status: 429 });
    }
    const event = await addEvent(c.job.jobCode, "note_comment", {
      noteId: note.id,
      name,
      text,
      ip: clientIp(req),
    });
    await notifyOwner(`Osservazione su «${label}» — ${s.title}`, [
      `${name} ha scritto un'osservazione.`,
      "",
      `Lavoro: ${s.title} (${s.jobCode})`,
      `Punto: ${label}`,
      "",
      text,
    ]);
    return Response.json({ ok: true, at: event.createdAt, name, text });
  }

  return Response.json({ error: "bad-action" }, { status: 400 });
}
