/**
 * Dati strutturali dei servizi (blueprint §7). I testi localizzati
 * (nome, claim, descrizione, deliverable) vivono in src/i18n/messages/.
 */
import { edition } from "./editorial";

export type TierId = "intimate" | "essential" | "signature" | "grand" | "editorial";

export type Service = {
  slug: string;
  /** immagine di anteprima nella pagina indice (default: prima della gallery) */
  cover?: string;
  /** gruppi del portfolio da cui attinge la selezione editoriale */
  galleryKeys: string[];
  /** slug delle categorie portfolio collegate (solo se c'è lavoro vero) */
  portfolioSlugs: string[];
  pricing:
    | { type: "quote" }
    | { type: "from"; from: string }
    | { type: "tiers"; tiers: { id: TierId; name: string; price: string }[] };
};

export const serviceDefaults: Service[] = [
  {
    slug: "moda",
    // ragazza in total white davanti alle rocce bianche (scelta esplicita)
    cover: "/images/portfolio/moda/DSC7090-copia.jpg",
    galleryKeys: ["portfolio/moda"],
    portfolioSlugs: ["moda"],
    pricing: { type: "quote" },
  },
  {
    slug: "e-commerce-prodotto",
    // scatto pubblicitario sneakers Versace: quadrato, resa piena nel box 4:3
    cover: "/images/portfolio/e-commerce/ecommerce-sneakers-argento.jpg",
    galleryKeys: ["portfolio/e-commerce", "portfolio/prodotto"],
    portfolioSlugs: ["e-commerce", "prodotto"],
    pricing: { type: "quote" },
  },
  {
    slug: "architettura-interni",
    cover: "/images/portfolio/real-estate/Ext-15-enhanced-sito-web.jpg",
    galleryKeys: [
      "portfolio/immobili-in-evidenza",
      "portfolio/architettura",
      "portfolio/interior",
      "portfolio/real-estate",
      "portfolio/hospitality",
      "portfolio/negozi",
    ],
    portfolioSlugs: ["architettura-interni", "real-estate", "negozi"],
    pricing: { type: "quote" },
  },
  {
    slug: "corporate-brand",
    cover: "/images/portfolio/corporate/Corporate-photography10-copia.jpg",
    galleryKeys: ["portfolio/corporate"],
    portfolioSlugs: ["corporate"],
    pricing: { type: "quote" },
  },
  {
    slug: "matrimoni",
    cover: "/images/home/M.C.-Weddings-Castelfalfi-Maurotoncelli11.jpg",
    galleryKeys: ["portfolio/matrimonio"],
    portfolioSlugs: ["matrimonio"],
    pricing: {
      type: "tiers",
      tiers: [
        { id: "intimate", name: "Intimate", price: "€800" },
        { id: "essential", name: "Essential", price: "€1.200" },
        { id: "signature", name: "Signature", price: "€2.800" },
        { id: "grand", name: "Grand", price: "€4.500" },
      ],
    },
  },
  {
    slug: "maternita",
    cover: "/images/portfolio/maternita/DSC0045-copia-1.jpg",
    galleryKeys: ["portfolio/maternita"],
    portfolioSlugs: ["maternita"],
    pricing: {
      type: "tiers",
      tiers: [
        { id: "essential", name: "Essential", price: "€300" },
        { id: "signature", name: "Signature", price: "€490" },
        { id: "editorial", name: "Editorial", price: "€790" },
      ],
    },
  },
  {
    slug: "eventi",
    galleryKeys: ["portfolio/eventi"],
    portfolioSlugs: ["eventi"],
    pricing: { type: "quote" },
  },
];

export const services = serviceDefaults.map((service) => {
  const cover = edition.images[`cover.${service.slug}`] ?? service.cover;
  if (service.pricing.type !== "tiers") return { ...service, cover };
  const tiers = service.pricing.tiers.map((tier) => ({
    ...tier, price: edition.copy[`price.${service.slug}.${tier.id}`] ?? tier.price,
  }));
  return { ...service, cover, pricing: { ...service.pricing, tiers } };
});

export const droneServiceSlugs = ["ispezioni", "sal-cantiere", "rilievi", "perizie"] as const;
export type DroneSlug = (typeof droneServiceSlugs)[number];

export function serviceBySlug(slug: string) {
  return services.find((s) => s.slug === slug);
}
