import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Mukta, Noto_Sans, Noto_Sans_Arabic, Noto_Sans_SC } from "next/font/google";
import "../globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { IrisLoader } from "@/components/IrisLoader";
import { Analytics } from "@/components/Analytics";
import { CookieBanner } from "@/components/CookieBanner";
import { StudioReady } from "@/components/StudioReady";
import { site, siteSameAs } from "@/data/site";
import { appearance, edition } from "@/data/editorial";
import { availabilityNotice } from "@/i18n/availability";
import { getMessages, isLocale, isRtlLocale, locales } from "@/i18n";
import { getAreaMessages } from "@/i18n/area";
import { getWebMessages } from "@/i18n/web";
import { areaEnabled } from "@/lib/area/db";
import { localBusinessNode, pageAlternates } from "@/lib/seo";

const mukta = Mukta({
  variable: "--font-mukta",
  weight: ["200", "300", "400", "500", "600", "700", "800"],
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const notoSans = Noto_Sans({
  variable: "--font-noto",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
});

const notoSansSc = Noto_Sans_SC({
  variable: "--font-noto-sc",
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  display: "swap",
});

const notoSansArabic = Noto_Sans_Arabic({
  variable: "--font-noto-ar",
  weight: ["400", "500", "600", "700"],
  subsets: ["arabic"],
  display: "swap",
});

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const m = getMessages(locale);
  return {
    metadataBase: new URL(site.url),
    title: {
      default: m.meta.titleDefault,
      template: `%s — ${site.name}`,
    },
    description: m.meta.description,
    // Le sottopagine sovrascrivono con il proprio path in generateMetadata
    alternates: pageAlternates(locale),
    openGraph: {
      siteName: site.name,
      locale,
      type: "website",
      images: [{ url: "/images/home/DSC7090-copia.jpg", width: 1920, height: 1280, alt: site.name }],
    },
    // Google Search Console: meta tag di verifica via env (nessun redeploy di codice)
    ...(process.env.GOOGLE_SITE_VERIFICATION
      ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
      : {}),
  };
}

const themeInit = `(function(){try{var t=localStorage.getItem("theme");if(!t){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

// L'iris loader è nell'HTML del server (copre la pagina fin dal primo paint,
// niente flash). Questo script — eseguito in modo sincrono prima del paint —
// lo spegne se l'animazione è già stata vista nella sessione o se l'utente
// preferisce ridurre il movimento.
const irisInit = `(function(){try{if(sessionStorage.getItem("iris-seen")||window.matchMedia("(prefers-reduced-motion: reduce)").matches){document.documentElement.setAttribute("data-iris","off")}else{sessionStorage.setItem("iris-seen","1")}}catch(e){}})()`;

/** Person + WebSite + LocalBusiness (GBP Peccioli): entità globali per Google. */
const personJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Person",
      "@id": `${site.url}/#person`,
      name: site.name,
      jobTitle: "Photographer & Videomaker",
      url: site.url,
      email: site.email,
      telephone: site.business.telephone,
      sameAs: siteSameAs(),
      workLocation: [
        { "@type": "Place", name: "Neuchâtel, Switzerland" },
        { "@type": "Place", name: "Peccioli, Tuscany, Italy" },
        { "@type": "Place", name: "Florence, Tuscany, Italy" },
      ],
      knowsLanguage: ["it", "en", "fr"],
    },
    {
      "@type": "WebSite",
      "@id": `${site.url}/#website`,
      url: site.url,
      name: site.name,
      publisher: { "@id": `${site.url}/#person` },
      inLanguage: locales,
    },
    {
      ...localBusinessNode({ url: site.url }),
      founder: { "@id": `${site.url}/#person` },
    },
  ],
};
export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const m = getMessages(locale);
  // Ingresso dell'area personale: compare solo dove l'area è accesa.
  const areaLabel = areaEnabled() ? getAreaMessages(locale).entry.title : null;
  const dir = isRtlLocale(locale) ? "rtl" : "ltr";
  const fontVars = [
    mukta.variable,
    locale === "ru" ? notoSans.variable : null,
    locale === "zh" ? notoSansSc.variable : null,
    locale === "ar" ? notoSansArabic.variable : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    // suppressHydrationWarning: data-theme viene impostato dallo script inline
    // prima dell'idratazione, quindi il server non lo conosce (pattern standard)
    <html lang={locale} dir={dir} className={`${fontVars} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Script inline puri (non next/script): devono eseguire in modo
            sincrono durante il parse, prima del primo paint. `beforeInteractive`
            li accoderebbe al runtime Next, che su Safari arriva dopo il paint. */}
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        <script dangerouslySetInnerHTML={{ __html: irisInit }} />
        {Object.keys(edition.style).length > 0 && <style id="site-appearance">{appearance(edition.style)}</style>}
      </head>
      <body className="min-h-full flex flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
        <IrisLoader />
        <Header locale={locale} nav={m.nav} languageLabel={m.common.language} areaLabel={areaLabel} />
        {edition.availability?.mode === "holiday" && (
          <div role="status" className="bg-foreground px-5 py-3 text-center text-sm text-background">
            {availabilityNotice(edition.availability, locale)}
          </div>
        )}
        <main className="flex-1">{children}</main>
        <Footer locale={locale} nav={m.nav} areaLabel={areaLabel} claim={m.brand.claim} locations={m.brand.locations} droneLink={m.footer.droneLink} webLink={getWebMessages(locale).footerLink} proofLink={m.footer.proofLink} cookiePrefsLabel={m.cookies.prefsLink} />
        <CookieBanner t={m.cookies} />
        <Analytics />
        {process.env.NODE_ENV === "development" && <StudioReady />}
      </body>
    </html>
  );
}
