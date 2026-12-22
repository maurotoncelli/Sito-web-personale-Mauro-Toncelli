/**
 * Dati strutturali della pagina «Siti web» (/servizi/siti-web).
 * I testi stanno in src/i18n/web/. I prezzi sono quelli del listino di
 * FlowDesk: pacchetti «Ecosistema» e piani di manutenzione. Se cambiano là,
 * si cambiano qui.
 */
import { edition } from "./editorial";

export const webPath = "/servizi/siti-web";

export const webOfferIds = ["starter", "pro", "shop"] as const;
export type WebOfferId = (typeof webOfferIds)[number];

/** Prezzo di partenza di ogni proposta. */
export const originalOffers: Record<WebOfferId, string> = {
  starter: "€2.200",
  pro: "€3.400",
  shop: "€3.800",
};

export const webCareIds = ["base", "blog"] as const;
export type WebCareId = (typeof webCareIds)[number];

/**
 * Canoni di manutenzione: il primo all'anno, il secondo al mese.
 * Il piano con le riprese ogni trimestre (390 €/mese) non è in pagina:
 * tolto da Mauro il 10 dicembre 2026, ci sta ripensando.
 */
export const originalCare: Record<WebCareId, { price: string; per: "year" | "month" }> = {
  base: { price: "€350", per: "year" },
  blog: { price: "€190", per: "month" },
};

export const webOfferPrices = { ...originalOffers };
for (const id of webOfferIds) webOfferPrices[id] = edition.copy[`price.web.${id}`] ?? originalOffers[id];
export const webCarePrices = { ...originalCare };
for (const id of webCareIds) webCarePrices[id] = { ...originalCare[id], price: edition.copy[`price.web.${id}`] ?? originalCare[id].price };
