import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  PrivateShowcase,
  type ShowcaseFilmView,
  type ShowcasePhotoView,
} from "@/components/area/PrivateShowcase";
import { buttonPrimary, buttonSecondary } from "@/components/area/api";
import { site } from "@/data/site";
import { weddingShowcaseFilms, weddingShowcasePhotos } from "@/data/wedding-showcase";
import { getMessages, isLocale } from "@/i18n";
import { getShowcaseMessages } from "@/i18n/showcase";
import { isShowcaseToken } from "@/lib/area/showcase";
import { fileUrl } from "@/lib/area/storage";

/**
 * Vetrina privata matrimoni (`/[locale]/privato/[token]`).
 * Accessibile solo tramite link segreto, non indicizzata, senza GA4.
 *
 * I film NON hanno alcun indirizzo nell'HTML: arrivano solo le copertine JPEG,
 * e il video parte da Cloudflare R2 solo quando il visitatore preme play.
 */
export const dynamic = "force-dynamic";

const ASSET_SECONDS = 6 * 3600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}): Promise<Metadata> {
  const { locale, token } = await params;
  if (!isLocale(locale) || !isShowcaseToken(token)) {
    return { robots: { index: false, follow: false } };
  }
  const t = getShowcaseMessages(locale);
  return {
    title: t.metaTitle,
    robots: { index: false, follow: false },
  };
}

export default async function PrivateWeddingShowcasePage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale, token } = await params;
  if (!isLocale(locale) || !isShowcaseToken(token)) notFound();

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
        photos={photos}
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
