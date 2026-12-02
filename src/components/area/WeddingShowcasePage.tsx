import Link from "next/link";
import {
  PrivateShowcase,
  type ShowcaseFilmView,
  type ShowcaseGalleryView,
  type ShowcasePhotoView,
} from "@/components/area/PrivateShowcase";
import { buttonPrimary, buttonSecondary } from "@/components/area/api";
import { mediaGroup } from "@/data/portfolio";
import { site } from "@/data/site";
import {
  weddingShowcaseFilms,
  weddingShowcasePhotos,
  weddingShowcasePortfolioGroups,
} from "@/data/wedding-showcase";
import { getMessages, type Locale } from "@/i18n";
import { getShowcaseMessages } from "@/i18n/showcase";
import { fileUrl } from "@/lib/area/storage";

/**
 * Vetrina privata matrimoni, resa dentro `/[locale]/area/[token]` quando il
 * codice corrisponde a `PRIVATE_SHOWCASE_TOKEN` (così non aggiunge funzioni
 * serverless su Vercel ed eredita tutte le protezioni `noindex` / `no-referrer`
 * / `no-store` / niente GA4 dell'area).
 *
 * I film NON hanno alcun indirizzo nell'HTML: arrivano solo le copertine JPEG,
 * e il video parte da Cloudflare R2 solo quando il visitatore preme play.
 */

const ASSET_SECONDS = 6 * 3600;

export async function WeddingShowcasePage({
  locale,
  token,
}: {
  locale: Locale;
  token: string;
}) {
  const t = getShowcaseMessages(locale);
  const m = getMessages(locale);

  const [films, photos] = await Promise.all([
    Promise.all(
      weddingShowcaseFilms.map(async (f): Promise<ShowcaseFilmView> => ({
        id: f.id,
        title: f.title,
        place: f.place,
        duration: f.duration,
        poster: await fileUrl(f.posterKey, { expires: ASSET_SECONDS, stable: true }),
      }))
    ),
    Promise.all(
      weddingShowcasePhotos.map(async (p): Promise<ShowcasePhotoView> => {
        const [thumb, view] = await Promise.all([
          fileUrl(p.thumbKey, { expires: ASSET_SECONDS, stable: true }),
          fileUrl(p.viewKey, { expires: ASSET_SECONDS, stable: true }),
        ]);
        return { id: p.id, thumb, view, width: p.width, height: p.height };
      })
    ),
  ]);

  // Foto di matrimonio già pubbliche nel portfolio del sito: non passano da R2,
  // le serve next/image come nelle pagine pubbliche (senza doppioni di indirizzo).
  const seen = new Set<string>();
  const portfolioPhotos: ShowcasePhotoView[] = weddingShowcasePortfolioGroups
    .flatMap((key) => mediaGroup(key))
    .filter((p) => (seen.has(p.src) ? false : (seen.add(p.src), true)))
    .map((p) => ({
      id: p.src,
      thumb: p.src,
      view: p.src,
      width: p.width,
      height: p.height,
      alt: p.title,
      site: true,
    }));

  const galleries: ShowcaseGalleryView[] = [
    {
      id: "reportage",
      eyebrow: t.photosEyebrow,
      title: t.photosTitle,
      intro: t.photosIntro,
      photos,
    },
    {
      id: "portfolio",
      eyebrow: t.portfolioEyebrow,
      title: t.portfolioTitle,
      intro: t.portfolioIntro,
      photos: portfolioPhotos,
    },
  ];

  const waHref = `https://wa.me/${site.whatsapp.replace(/^\+/, "")}?text=${encodeURIComponent(t.whatsappMessage)}`;

  return (
    <div className="mx-auto max-w-[1400px] px-5 py-14 md:px-8 md:py-20">
      <header className="max-w-3xl pb-12 md:pb-16">
        <p className="eyebrow">{t.eyebrow}</p>
        <h1 className="mt-3 text-3xl leading-[1.12] md:text-5xl">{t.title}</h1>
        <p className="mt-5 text-base leading-relaxed text-muted md:text-lg">{t.intro}</p>
        <p className="mt-4 text-xs tracking-[0.06em] text-muted/80">{t.confidentialNote}</p>
      </header>

      <PrivateShowcase
        token={token}
        films={films}
        galleries={galleries}
        t={t}
        common={{
          close: m.common.close,
          previous: m.common.previous,
          next: m.common.next,
        }}
      />

      <section className="mt-20 border-t border-border pt-12 md:mt-24 md:pt-16">
        <div className="max-w-2xl">
          <p className="eyebrow">{t.ctaEyebrow}</p>
          <h2 className="mt-2 text-2xl md:text-3xl">{t.ctaTitle}</h2>
          <p className="mt-3 text-muted">{t.ctaText}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonPrimary}
            >
              {t.ctaWhatsapp}
            </a>
            <Link href={`/${locale}/contatti`} className={buttonSecondary}>
              {t.ctaContact}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
