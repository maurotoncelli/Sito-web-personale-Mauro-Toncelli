import { clientIp } from "@/lib/area/auth";
import { cleanText, clientContext } from "@/lib/area/client-request";
import { addEvent, recentEventCount } from "@/lib/area/db";
import { notifyOwner } from "@/lib/area/notify";

/**
 * Il cliente dichiara di aver fatto il bonifico. NON sblocca niente: la rata
 * passa «in verifica» e Mauro riceve l'avviso. Lo sblocco arriva solo quando
 * Mauro vede l'accredito e la segna pagata in FlowDesk.
 */

type Ctx = { params: Promise<{ token: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const c = await clientContext(req, token);
  if (c instanceof Response) return c;

  const rateId = cleanText(c.body.rateId, 40);
  // Vale anche il nome provvisorio («a1») di una rata nata da un preventivo
  // accettato: la pagina del cliente può essere rimasta aperta da prima.
  const rate = c.view.rates.find((r) => r.id === rateId || r.ref === rateId);
  if (!rate || !rate.payable) return Response.json({ error: "bad-rate" }, { status: 400 });
  if (rate.state === "paid" || rate.state === "review") {
    return Response.json({ ok: true, state: rate.state });
  }
  if (c.preview) return Response.json({ ok: true, state: "review", preview: true });

  if ((await recentEventCount(c.job.jobCode, ["transfer_declared"], 60)) >= 6) {
    return Response.json({ error: "too-many" }, { status: 429 });
  }

  const name = cleanText(c.body.name, 80);
  await addEvent(c.job.jobCode, "transfer_declared", {
    rateId: rate.id,
    reference: rate.reference,
    amount: rate.amount,
    name,
    ip: clientIp(req),
  });

  const s = c.job.snapshot;
  await notifyOwner(`Bonifico dichiarato — ${s.title}`, [
    `${s.client.name} dice di aver fatto il bonifico.`,
    "",
    `Lavoro: ${s.title} (${s.jobCode})`,
    `Rata: ${rate.label} — ${rate.amount.toFixed(2)} ${s.currency}`,
    `Causale: ${rate.reference}`,
    name ? `Dichiarato da: ${name}` : "",
    "",
    "Non è ancora un pagamento: quando vedi l'accredito sul conto, segna la rata come pagata in FlowDesk e i file si sbloccano.",
  ]);

  return Response.json({ ok: true, state: "review" });
}
