import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { site } from "@/data/site";
import { isLocale } from "@/i18n";
import { getAreaPrivacy } from "@/i18n/area/privacy";
import { areaEnabled } from "@/lib/area/db";
import { fill } from "@/lib/area/format";

/**
 * Informativa sulla privacy dell'area personale. Il testo sta in
 * `src/i18n/area/privacy/`, una lingua per file; qui c'è solo l'impaginazione.
 * È collegata in fondo alla pagina di ogni lavoro e all'ingresso dell'area.
 */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: getAreaPrivacy(locale).title,
    robots: { index: false, follow: false },
    alternates: {},
  };
}

export default async function AreaPrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale) || !areaEnabled()) notFound();
  const doc = getAreaPrivacy(locale);
  const values = { email: site.email };

  return (
    // `break-words` + `hyphens-auto`: in russo e tedesco le parole lunghe del
    // titolo non devono far scorrere la pagina di lato sul telefono.
    <article className="mx-auto max-w-3xl px-5 py-16 break-words hyphens-auto md:px-8 md:py-24">
      <p className="eyebrow">
        <Link href={`/${locale}/area`} className="underline-offset-4 hover:underline">
          {doc.backLabel}
        </Link>
      </p>
      <h1 className="mt-2 text-3xl md:text-4xl">{doc.title}</h1>
      <p className="mt-4 text-sm text-muted">{doc.version}</p>
      {doc.translationNote && <p className="mt-2 text-sm text-muted">{doc.translationNote}</p>}

      {doc.sections.map((section) => (
        <section key={section.title} className="mt-10 border-t border-border pt-8">
          <h2 className="text-xl md:text-2xl">{section.title}</h2>
          {section.text.map((paragraph) => (
            <p key={paragraph} className="mt-4">
              {fill(paragraph, values)}
            </p>
          ))}
          {section.list.length > 0 && (
            <ul className="mt-4 grid list-disc gap-2 ps-5">
              {section.list.map((item) => (
                <li key={item}>{fill(item, values)}</li>
              ))}
            </ul>
          )}
          {section.after.map((paragraph) => (
            <p key={paragraph} className="mt-4">
              {fill(paragraph, values)}
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}
