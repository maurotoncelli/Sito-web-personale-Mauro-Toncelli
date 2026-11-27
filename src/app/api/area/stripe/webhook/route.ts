import { addEvent, areaEnabled, claimStripeEvent, getJobByCode } from "@/lib/area/db";
import { notifyOwner } from "@/lib/area/notify";
import { stripeEnabled, verifyStripeSignature } from "@/lib/area/stripe";

/**
 * Messaggi di Stripe. È l'unico punto in cui una rata diventa «pagata con
 * carta», e solo se il messaggio porta la firma di Stripe.
 *
 * Non ancora provato contro Stripe (il conto italiano arriva a gennaio):
 * prima di accenderlo va fatto un pagamento di prova con le chiavi di test.
 */

type StripeObject = {
  id?: string;
  payment_status?: string;
  amount_total?: number;
  amount?: number;
  amount_refunded?: number;
  refunded?: boolean;
  currency?: string;
  payment_intent?: string;
  metadata?: { job_code?: string; rate_id?: string };
};

export async function POST(req: Request) {
  if (!areaEnabled() || !stripeEnabled()) return new Response("disabled", { status: 503 });

  const raw = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!verifyStripeSignature(raw, signature, process.env.STRIPE_WEBHOOK_SECRET!)) {
    return new Response("bad signature", { status: 400 });
  }

  let event: { id?: string; type?: string; data?: { object?: StripeObject } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("bad json", { status: 400 });
  }
  const obj = event.data?.object;
  const jobCode = obj?.metadata?.job_code;
  const rateId = obj?.metadata?.rate_id;
  if (!event.id || !obj || !jobCode || !rateId) return Response.json({ ignored: true });

  const paid =
    (event.type === "checkout.session.completed" && obj.payment_status === "paid") ||
    event.type === "checkout.session.async_payment_succeeded";
  const refunded = event.type === "charge.refunded" && obj.refunded === true;
  if (!paid && !refunded) return Response.json({ ignored: true });

  const job = await getJobByCode(jobCode);
  if (!job) return Response.json({ ignored: true });
  // Stripe può mandare due volte lo stesso messaggio: vale solo il primo.
  if (!(await claimStripeEvent(event.id))) return Response.json({ duplicate: true });

  const currency = (obj.currency ?? job.snapshot.currency).toUpperCase();
  const rate = job.snapshot.rates.find((r) => r.id === rateId);
  const label = rate?.label ?? rateId;

  if (paid) {
    const amount = (obj.amount_total ?? 0) / 100;
    await addEvent(jobCode, "payment_succeeded", {
      rateId,
      amount,
      currency,
      method: "card",
      sessionId: obj.id,
      paymentIntent: obj.payment_intent,
    });
    await notifyOwner(`Pagamento ricevuto — ${job.snapshot.title}`, [
      `${job.snapshot.client.name} ha pagato con carta.`,
      "",
      `Lavoro: ${job.snapshot.title} (${jobCode})`,
      `Rata: ${label} — ${amount.toFixed(2)} ${currency}`,
      "",
      "I file legati a questa rata sono già sbloccati. FlowDesk segnerà la rata come pagata alla prossima lettura.",
    ]);
  } else {
    const amount = (obj.amount_refunded ?? 0) / 100;
    await addEvent(jobCode, "payment_refunded", {
      rateId,
      amount,
      currency,
      chargeId: obj.id,
      paymentIntent: obj.payment_intent,
    });
    await notifyOwner(`Rimborso — ${job.snapshot.title}`, [
      `Rimborso su carta registrato da Stripe.`,
      "",
      `Lavoro: ${job.snapshot.title} (${jobCode})`,
      `Rata: ${label} — ${amount.toFixed(2)} ${currency}`,
    ]);
  }
  return Response.json({ ok: true });
}
