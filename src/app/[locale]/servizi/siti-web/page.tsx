import type { Metadata } from "next";
import Image from "next/image";
import { site } from "@/data/site";
import {
  webCareIds,
  webCarePrices,
  webExampleIds,
  webExamples,
  webOfferIds,
  webOfferPrices,
  webPath,
} from "@/data/web";
import { CtaSection } from "@/components/CtaSection";
import { getMessages } from "@/i18n";
import { getWebMessages, withPrice } from "@/i18n/web";
import { pageAlternates, serviceJsonLd } from "@/lib/seo";

/**
 * Pagina «Siti web»: discreta come la sezione drone (fuori dal menu e dalla
 * home), raggiungibile dal fondo dei Servizi e dal piè di pagina.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const w = getWebMessages(locale);
  return {
    title: w.metaTitle,
    description: withPrice(w.metaDescription, webOfferPrices.starter),
    alternates: pageAlternates(locale, webPath),
  };
}

export default async function SitiWebPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const m = getMessages(locale);
  const w = getWebMessages(locale);
  const description = withPrice(w.metaDescription, webOfferPrices.starter);

  const jsonLd = serviceJsonLd({
    name: w.metaTitle,
    description,
    url: `${site.url}/${locale}${webPath}`,
    serviceType: w.footerLink,
    areaServed: site.business.areaServed,
    pricing: { type: "from", from: webOfferPrices.starter },
    fromPrefix: m.services.fromPrefix,
    onQuoteLabel: m.common.onQuote,
  });
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: w.faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <div className="mx-auto max-w-[1400px] px-5 py-16 md:px-8">
        <p className="eyebrow">{w.eyebrow}</p>
        <h1 className="mt-2 text-3xl md:text-4xl">{w.title}</h1>
        <p className="mt-4 max-w-2xl text-muted">{w.intro}</p>

        <h2 className="eyebrow mt-16">{w.offersTitle}</h2>
        <div className="mt-4 grid gap-6 md:grid-cols-3">
          {webOfferIds.map((id) => (
            <div key={id} className="border border-border p-8">
              <h3 className="text-lg tracking-[0.05em]">{w.offers[id].name}</h3>
              <p className="mt-1 text-sm font-medium tracking-[0.15em] text-muted uppercase">
                {withPrice(w.priceFrom, webOfferPrices[id])}
              </p>
              <p className="mt-3 text-sm text-muted">{w.offers[id].description}</p>
            </div>
          ))}
        </div>

        <h2 className="eyebrow mt-16">{w.includesTitle}</h2>
        <ul className="mt-4 max-w-3xl space-y-3">
          {w.includes.map((line) => (
            <li key={line} className="flex gap-3 border-b border-border pb-3">
              <span aria-hidden className="text-muted">—</span>
              {line}
            </li>
          ))}
        </ul>

        <h2 className="eyebrow mt-16">{w.examplesTitle}</h2>
        <div className="mt-4 grid gap-8 md:grid-cols-3">
          {webExampleIds.map((id) => {
            const example = webExamples[id];
            return (
              <a
                key={id}
                href={example.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group block"
              >
                <div className="relative aspect-[16/10] overflow-hidden border border-border bg-surface">
                  <Image
                    src={example.image}
                    alt={`${example.name} — ${example.domain}`}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover object-top transition-transform duration-700 group-hover:scale-105"
                  />
                </div>
                <h3 className="mt-4 text-lg tracking-[0.05em]">{example.name}</h3>
                <p className="mt-1 text-sm text-muted">{w.examples[id]}</p>
                <p className="mt-3 text-xs font-medium tracking-[0.2em] text-muted uppercase group-hover:text-foreground">
                  <span dir="ltr">{example.domain}</span> · {w.visit} →
                </p>
              </a>
            );
          })}
        </div>

        <h2 className="eyebrow mt-16">{w.careTitle}</h2>
        <p className="mt-4 max-w-2xl text-muted">{w.careIntro}</p>
        <dl className="mt-6 max-w-3xl">
          {webCareIds.map((id) => {
            const { price, per } = webCarePrices[id];
            return (
              <div key={id} className="border-b border-border py-4">
                <dt className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <span className="font-semibold">{w.care[id].name}</span>
                  <span className="text-sm font-medium tracking-[0.15em] text-muted uppercase">
                    {withPrice(per === "year" ? w.pricePerYear : w.pricePerMonth, price)}
                  </span>
                </dt>
                <dd className="mt-1 text-sm text-muted">{w.care[id].description}</dd>
              </div>
            );
          })}
        </dl>

        <h2 className="eyebrow mt-16">{w.faqTitle}</h2>
        <dl className="mt-4 max-w-3xl space-y-6">
          {w.faq.map((f) => (
            <div key={f.q}>
              <dt className="font-semibold">{f.q}</dt>
              <dd className="mt-1 text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>

        <p className="mt-12 text-sm text-muted">{w.areaNote}</p>
      </div>
      <CtaSection locale={locale} title={w.ctaTitle} subtitle={w.ctaSubtitle} button={m.cta.button} />
    </>
  );
}
