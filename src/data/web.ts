/**
 * Dati strutturali della pagina «Siti web» (/servizi/siti-web).
 * I testi stanno in src/i18n/web/. I prezzi sono quelli del listino di
 * FlowDesk: pacchetti «Ecosistema» e piani di manutenzione. Se cambiano là,
 * si cambiano qui.
 */
export const webPath = "/servizi/siti-web";

export const webOfferIds = ["starter", "pro", "shop"] as const;
export type WebOfferId = (typeof webOfferIds)[number];

/** Prezzo di partenza di ogni proposta. */
export const webOfferPrices: Record<WebOfferId, string> = {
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
export const webCarePrices: Record<WebCareId, { price: string; per: "year" | "month" }> = {
  base: { price: "€350", per: "year" },
  blog: { price: "€190", per: "month" },
};

export const webExampleIds = ["aion", "novi", "novaterra"] as const;
export type WebExampleId = (typeof webExampleIds)[number];

/** Siti già online, scelti da Mauro. L'immagine è la prima schermata del sito. */
export const webExamples: Record<WebExampleId, { name: string; url: string; domain: string; image: string }> = {
  aion: {
    name: "Aion & Verulae",
    url: "https://aion-verulae.it",
    domain: "aion-verulae.it",
    image: "/images/siti-web/aion-verulae.jpg",
  },
  novi: {
    name: "Dott. Michele Novi",
    url: "https://www.michelenovi.it",
    domain: "michelenovi.it",
    image: "/images/siti-web/michele-novi.jpg",
  },
  novaterra: {
    name: "Novaterra",
    url: "https://novaterra.work",
    domain: "novaterra.work",
    image: "/images/siti-web/novaterra.jpg",
  },
};
