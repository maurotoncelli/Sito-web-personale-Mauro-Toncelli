import { cleanText, clientContext } from "@/lib/area/client-request";
import { addEvent, recentEventCount } from "@/lib/area/db";
import { createCheckoutSession, stripeEnabled } from "@/lib/area/stripe";
import { isLocale } from "@/i18n";
import { site } from "@/data/site";

/**
 * Pagamento con carta: apre la pagina di pagamento di Stripe per una rata.
 * La rata risulta pagata solo quando Stripe lo conferma con un messaggio
 * firmato (vedi stripe/webhook), non quando il cliente torna sulla pagina.
 * Spento finché non ci sono le chiavi del conto Stripe.
 */

type Ctx = { params: Promise<{ token: string }> };

/** Lingue che la pagina di Stripe conosce tra quelle del sito. */
const STRIPE_LOCALES = new Set(["it", "en", "de", "fr", "es", "zh", "ru"]);

export async function POST(req: Request, ctx: Ctx) {
  if (!stripeEnabled()) return Response.json({ error: "card-disabled" }, { status: 503 });
  const { token } = await ctx.params;
  const c = await clientContext(req, token);
  if (c instanceof Response) return c;

  const rateId = cleanText(c.body.rateId, 40);
  // Vale anche il nome provvisorio («a1») di una rata nata da un preventivo accettato.
  const rate = c.view.rates.find((r) => r.id === rateId || r.ref === rateId);
  if (!rate || !rate.payable || rate.amount <= 0) {
    return Response.json({ error: "bad-rate" }, { status: 400 });
  }
  if (rate.state === "paid") return Response.json({ error: "already-paid" }, { status: 409 });
  if (c.preview) return Response.json({ error: "preview" }, { status: 400 });
  if ((await recentEventCount(c.job.jobCode, ["checkout_started"], 60)) >= 20) {
    return Response.json({ error: "too-many" }, { status: 429 });
  }

  const locale = isLocale(String(c.body.locale)) ? String(c.body.locale) : c.job.lang;
  const base = process.env.NODE_ENV === "production" ? site.url : new URL(req.url).origin;
  const page = `${base}/${locale}/area/${token}`;
  const s = c.job.snapshot;

  try {
    const session = await createCheckoutSession({
      jobCode: s.jobCode,
      rateId: rate.id,
      title: `${rate.label} — ${s.title} (${rate.reference})`,
      amount: rate.amount,
      currency: s.currency,
      successUrl: `${page}?pagamento=ok#pagamenti`,
      cancelUrl: `${page}#pagamenti`,
      locale: STRIPE_LOCALES.has(locale) ? locale : undefined,
    });
    await addEvent(s.jobCode, "checkout_started", {
      rateId: rate.id,
      amount: rate.amount,
      sessionId: session.id,
    });
    return Response.json({ url: session.url });
  } catch (err) {
    console.error("area pay failed:", err);
    return Response.json({ error: "card-failed" }, { status: 502 });
  }
}
