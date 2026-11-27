import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Pagamento con carta tramite Stripe Checkout, senza la libreria di Stripe:
 * bastano due chiamate. Resta spento finché non ci sono le due variabili
 * `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` (conto italiano, da gennaio).
 *
 * Non ancora provato contro Stripe: la firma è coperta da una prova
 * automatica, il resto va verificato con le chiavi di test.
 */

const API = "https://api.stripe.com/v1";
const TOLERANCE_SECONDS = 300;

export function stripeEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);
}

/** Valute senza centesimi: l'importo si manda intero. */
const ZERO_DECIMAL = new Set(["JPY", "KRW", "VND", "CLP"]);

export function toMinorUnits(amount: number, currency: string): number {
  return ZERO_DECIMAL.has(currency.toUpperCase()) ? Math.round(amount) : Math.round(amount * 100);
}

export async function createCheckoutSession(input: {
  jobCode: string;
  rateId: string;
  title: string;
  amount: number;
  currency: string;
  successUrl: string;
  cancelUrl: string;
  locale?: string;
}): Promise<{ id: string; url: string }> {
  const body = new URLSearchParams({
    mode: "payment",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": input.currency.toLowerCase(),
    "line_items[0][price_data][unit_amount]": String(toMinorUnits(input.amount, input.currency)),
    "line_items[0][price_data][product_data][name]": input.title,
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    client_reference_id: `${input.jobCode}:${input.rateId}`,
    "metadata[job_code]": input.jobCode,
    "metadata[rate_id]": input.rateId,
    "payment_intent_data[description]": input.title,
    "payment_intent_data[metadata][job_code]": input.jobCode,
    "payment_intent_data[metadata][rate_id]": input.rateId,
  });
  if (input.locale) body.set("locale", input.locale);

  const res = await fetch(`${API}/checkout/sessions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const data = (await res.json()) as { id?: string; url?: string; error?: { message?: string } };
  if (!res.ok || !data.id || !data.url) {
    throw new Error(`stripe: ${data.error?.message ?? res.status}`);
  }
  return { id: data.id, url: data.url };
}

/**
 * Verifica la firma che Stripe mette sui suoi messaggi
 * (`Stripe-Signature: t=…,v1=…`). Solo un messaggio firmato vale come pagamento.
 */
export function verifyStripeSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): boolean {
  if (!header) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = parts.find(([k]) => k === "t")?.[1];
  const signatures = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || signatures.length === 0) return false;
  if (Math.abs(nowSeconds - Number(t)) > TOLERANCE_SECONDS) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex"));
  return signatures.some((sig) => {
    const given = Buffer.from(sig);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}
