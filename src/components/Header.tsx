"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { site } from "@/data/site";
import type { Messages } from "@/i18n";
import { ThemeToggle } from "./ThemeToggle";
import { SocialIcons } from "./SocialIcons";
import { LanguageSwitcher } from "./LanguageSwitcher";

export function Header({
  locale,
  nav,
  languageLabel,
  areaLabel,
}: {
  locale: string;
  nav: Messages["nav"];
  languageLabel: string;
  /** Nome dell'area personale dei clienti; assente dove l'area è spenta. */
  areaLabel?: string | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);

  // Chiude il menu mobile al cambio pagina (state adjustment durante il render)
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  const items = [
    { href: `/${locale}/portfolio`, label: nav.portfolio },
    { href: `/${locale}/servizi`, label: nav.services },
    { href: `/${locale}/journal`, label: nav.journal },
    { href: `/${locale}/about`, label: nav.about },
    { href: `/${locale}/contatti`, label: nav.contact },
  ];

  const areaHref = `/${locale}/area`;
  const areaActive = pathname === areaHref || pathname.startsWith(areaHref + "/");

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      {/* Fascia ampia con menu centrato, come il tema attuale */}
      <div className="relative mx-auto flex h-[84px] max-w-[1400px] items-center justify-between px-5 md:h-[104px] md:px-8">
        {/* Logo: due righe, extra bold, come tema attuale */}
        <Link
          href={`/${locale}`}
          onClick={() => setOpen(false)}
          className="max-w-[7.5em] text-[1.35rem] font-extrabold uppercase leading-[1.05] tracking-[0.01em]"
        >
          {site.name}
        </Link>

        {/* Nav estesa solo da lg (1024px): sotto — incluso iPad portrait a 768px —
            non c'è spazio per logo + 5 voci senza sovrapposizioni.
            I social non stanno nella barra: solo nel menu mobile aperto,
            nel footer e nella pagina contatti. */}
        <nav
          className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 lg:flex"
          aria-label="Principale"
        >
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-[13px] font-semibold tracking-[0.1em] uppercase text-foreground transition-opacity hover:opacity-70 ${
                  active ? "underline decoration-wavy decoration-1 underline-offset-[6px]" : ""
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-5 lg:flex">
          {/* Ingresso dei clienti: icona sempre, scritta solo dove c'è spazio (da xl). */}
          {areaLabel && (
            <Link
              href={areaHref}
              aria-label={areaLabel}
              title={areaLabel}
              className={`flex items-center gap-2 text-[13px] font-semibold tracking-[0.1em] uppercase text-foreground transition-opacity hover:opacity-70 ${
                areaActive ? "underline decoration-wavy decoration-1 underline-offset-[6px]" : ""
              }`}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <circle cx="12" cy="8" r="3.75" />
                <path d="M4.5 20.25c.9-3.6 3.9-5.5 7.5-5.5s6.6 1.9 7.5 5.5" />
              </svg>
              <span className="hidden xl:inline">{areaLabel}</span>
            </Link>
          )}
          <LanguageSwitcher locale={locale} label={languageLabel} />
          <ThemeToggle />
        </div>

        <div className="flex items-center gap-3 lg:hidden">
          <LanguageSwitcher locale={locale} label={languageLabel} />
          <ThemeToggle />
          <button
            type="button"
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="flex h-10 w-10 flex-col items-center justify-center gap-1.5"
          >
            <span
              className={`h-px w-6 bg-foreground transition-transform ${
                open ? "translate-y-[3.5px] rotate-45" : ""
              }`}
            />
            <span
              className={`h-px w-6 bg-foreground transition-transform ${
                open ? "-translate-y-[3.5px] -rotate-45" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {open && (
        // absolute top-full (non fixed): il backdrop-blur dell'header crea un
        // containing block che su iOS àncora i `fixed` all'header stesso,
        // facendo collassare il pannello. Altezza esplicita in dvh.
        <nav
          className="absolute inset-x-0 top-full z-40 flex h-[calc(100dvh-84px)] flex-col gap-2 overflow-y-auto bg-background px-8 py-10 md:h-[calc(100dvh-104px)] lg:hidden"
          aria-label="Menu mobile"
        >
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              // Chiusura esplicita: se la voce è la pagina corrente l'URL non
              // cambia e lo state adjustment sul pathname non scatta mai
              onClick={() => setOpen(false)}
              className="border-b border-border py-4 text-xl font-semibold tracking-[0.1em] uppercase"
            >
              {item.label}
            </Link>
          ))}
          {areaLabel && (
            <Link
              href={areaHref}
              onClick={() => setOpen(false)}
              className="border-b border-border py-4 text-xl font-semibold tracking-[0.1em] uppercase"
            >
              {areaLabel}
            </Link>
          )}
          <SocialIcons className="mt-8" />
        </nav>
      )}
    </header>
  );
}
