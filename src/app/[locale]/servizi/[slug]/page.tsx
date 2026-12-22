import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { services, serviceBySlug } from "@/data/services";
import { mediaGroup, servicePhotos } from "@/data/portfolio";
import { videosForCategories } from "@/data/videos";
import { toGalleryItems } from "@/data/gallery-items";
import { Gallery } from "@/components/Gallery";
import { AutoPreview, VideoShowcase } from "@/components/VideoShowcase";
import { CtaSection } from "@/components/CtaSection";
import { site } from "@/data/site";
import { getMessages } from "@/i18n";
import { editorialMeta, pageAlternates, metaDescription, serviceJsonLd } from "@/lib/seo";
import { photoAlt } from "@/data/editorial";

export function generateStaticParams() {
  // e-commerce-prodotto ha una landing dedicata (route statica omonima che
  // vince su questa dinamica): la escludiamo per non generare due volte lo
  // stesso path.
  return services.filter((s) => s.slug !== "e-commerce-prodotto").map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const service = serviceBySlug(slug);
  if (!service) return {};
  const m = getMessages(locale);
  const text = m.services.items[slug as keyof typeof m.services.items];
  return {
    title: text.name,
    description: metaDescription(text.description),
    ...editorialMeta(locale, `/servizi/${slug}`),
    alternates: pageAlternates(locale, `/servizi/${slug}`),
  };
}

export default async function ServicePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const service = serviceBySlug(slug);
  if (!service) notFound();
  const m = getMessages(locale);
  const text = m.services.items[slug as keyof typeof m.services.items];
  const d = m.services.detail;

  const photos = servicePhotos(service.galleryKeys);
  const films = videosForCategories(service.portfolioSlugs);
  const filmTitle = "filmTitle" in text && films.length ? text.filmTitle : null;
  const preview = filmTitle ? films.find((film) => !film.vertical) : null;
  // Nel portfolio i film aprono la griglia; qui la prima slide è sempre una foto.
  const gallery = toGalleryItems(photos).concat(filmTitle ? [] : toGalleryItems([], films));
  const hero = service.cover ?? mediaGroup(service.galleryKeys[0])[0]?.src ?? preview?.poster;
  const related = services.filter((s) => s.slug !== service.slug).slice(0, 3);

  const tierIncludes =
    "tiers" in text ? (text as { tiers: Record<string, string[]> }).tiers : undefined;
  const faq = "faq" in text ? (text as { faq: { q: string; a: string }[] }).faq : undefined;

  const jsonLd = serviceJsonLd({
    name: text.name,
    description: text.description,
    url: `${site.url}/${locale}/servizi/${slug}`,
    serviceType: text.name,
    areaServed: service.pricing.type === "tiers" ? ["Italia", "Toscana"] : ["Europa", "Italia", "Svizzera", "Toscana"],
    pricing: service.pricing,
    fromPrefix: m.services.fromPrefix,
    onQuoteLabel: m.common.onQuote,
  });

  /** FAQPage: idoneo ai rich result Google e leggibile dai crawler AI. */
  const faqJsonLd = faq
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      }
    : null;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {faqJsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      )}

      {/* Hero servizio */}
      <section className="relative">
        {hero && (
          <div className="relative h-[50vh] min-h-[320px] w-full overflow-hidden bg-black">
            <Image
              data-studio-image={`cover.${slug}`}
              src={hero}
              alt={photoAlt(hero, locale, text.name)}
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            {preview && (
              <AutoPreview
                video={preview}
                hero
                className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-700 motion-reduce:hidden"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 to-black/15" />
          </div>
        )}
        <div
          className={
            hero
              ? "absolute bottom-0 left-0 right-0 mx-auto max-w-[1400px] px-5 pb-10 text-white md:px-8"
              : "mx-auto max-w-[1400px] px-5 pt-16 md:px-8"
          }
        >
          <p className={`eyebrow ${hero ? "!text-white/70" : ""}`}>{m.services.eyebrow}</p>
          <h1 data-studio-text={`services.items.${slug}.name`} className="mt-1 text-3xl md:text-5xl">{text.name}</h1>
          <p data-studio-text={`services.items.${slug}.claim`} className={`mt-2 text-lg ${hero ? "text-white/85" : "text-muted"}`}>{text.claim}</p>
          {filmTitle && (
            <a href="#film" className="mt-5 inline-flex items-center gap-3 border-b border-white/60 pb-1 text-sm tracking-widest uppercase hover:border-white">
              {filmTitle} <span aria-hidden>↓</span>
            </a>
          )}
        </div>
      </section>

      {gallery.length > 0 && (
        <Gallery
          album={`service.${slug}`}
          items={gallery}
          label={text.name}
          common={m.common}
          carousel={{
            heading: d.fromPortfolio,
            href: `/${locale}/portfolio?categoria=${service.portfolioSlugs[0]}`,
            linkLabel: m.common.seeAllPortfolio,
          }}
        />
      )}

      <div className="mx-auto max-w-[1400px] px-5 py-14 md:px-8">
        {/* Descrizione + deliverable */}
        <div className="grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="eyebrow">{d.theService}</h2>
            <p data-studio-text={`services.items.${slug}.description`} className="mt-4 text-lg leading-relaxed">{text.description}</p>
          </div>
          <div>
            <h2 className="eyebrow">{d.includes}</h2>
            <ul className="mt-4 space-y-3">
              {text.deliverables.map((item) => (
                <li key={item} className="flex gap-3 border-b border-border pb-3">
                  <span aria-hidden className="text-muted">—</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {filmTitle && (
          <section id="film" className="mt-14 scroll-mt-24 border-t border-border pt-12">
            <h2 className="mb-8 text-3xl md:text-5xl">{filmTitle}</h2>
            <VideoShowcase videos={films} playLabel={m.common.playVideo} closeLabel={m.common.close} service />
          </section>
        )}

        {/* Prezzi */}
        <div className="mt-16">
          <h2 className="eyebrow">{d.investment}</h2>
          {service.pricing.type === "tiers" ? (
            <div className={`mt-6 grid gap-4 sm:grid-cols-2 ${service.pricing.tiers.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
              {service.pricing.tiers.map((tier) => (
                <div key={tier.id} className="border border-border p-6">
                  <h3 className="text-sm tracking-[0.15em]">{tier.name}</h3>
                  <p data-studio-text={`price.${slug}.${tier.id}`} className="mt-2 text-2xl font-light">{tier.price}</p>
                  <ul className="mt-4 space-y-2 text-sm text-muted">
                    {(tierIncludes?.[tier.id] ?? []).map((inc) => (
                      <li key={inc}>{inc}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-2xl font-light">
              {service.pricing.type === "from"
                ? `${m.services.fromPrefix} ${service.pricing.from}`
                : m.common.onQuote}
            </p>
          )}
          {"pricingNote" in text && (
            <p className="mt-3 text-sm text-muted">{(text as { pricingNote: string }).pricingNote}</p>
          )}
          {/* Tier = servizi B2C (matrimoni, maternità): prezzo finale IVA inclusa.
              Gli altri servizi (B2B) restano "+ IVA". */}
          <p className="mt-3 text-xs text-muted">
            {service.pricing.type === "tiers" ? m.common.vatIncluded : m.common.plusVat}
          </p>
        </div>

        {/* Come lavoro */}
        <div className="mt-16">
          <h2 className="eyebrow">{d.howIWork}</h2>
          <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {d.steps.map((step, i) => (
              <li key={step.title} className="border-t border-border pt-4">
                <span className="text-2xl font-extrabold text-muted/50">0{i + 1}</span>
                <h3 className="mt-2 text-sm tracking-[0.05em]">{step.title}</h3>
                <p className="mt-1 text-sm text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>

        {/* FAQ (dal vecchio sito, riviste con i dati attuali) */}
        {faq && faq.length > 0 && (
          <div className="mt-16">
            <h2 className="eyebrow">{d.faqTitle}</h2>
            <div className="mt-6 max-w-3xl">
              {faq.map((f) => (
                <details key={f.q} className="group border-b border-border py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-semibold">
                    {f.q}
                    <span
                      aria-hidden
                      className="text-xl font-light text-muted transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-[15px] leading-relaxed text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        )}

        {/* Servizi correlati */}
        <div className="mt-16 border-t border-border pt-10">
          <h2 className="eyebrow">{d.otherServices}</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            {related.map((s) => (
              <Link
                key={s.slug}
                href={`/${locale}/servizi/${s.slug}`}
                className="rounded-full border border-border px-4 py-1.5 text-[13px] font-medium tracking-[0.05em] uppercase text-muted transition-colors hover:border-foreground hover:text-foreground"
              >
                {m.services.items[s.slug as keyof typeof m.services.items].name}
              </Link>
            ))}
          </div>
        </div>
      </div>

      <CtaSection locale={locale} title={d.ctaTitle} subtitle={d.ctaSubtitle} button={m.cta.button} />
    </>
  );
}
