"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CONSENT_CHANGE_EVENT, getConsent } from "@/lib/consent";

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

/**
 * GA4 (blueprint §8), caricato SOLO dopo il consenso del cookie banner
 * (approccio conforme GDPR/Garante). Consent Mode v2: ads sempre negati,
 * statistiche concesse perché l'utente ha accettato.
 */
export function Analytics() {
  const [enabled, setEnabled] = useState(false);
  // Area clienti e vetrina privata: l'indirizzo contiene il codice segreto,
  // quindi lì le statistiche restano spente anche se GA è già stato caricato prima.
  const pathname = usePathname() ?? "";
  const inArea = /^\/[a-z]{2}\/(area|privato)(\/|$)/.test(pathname);

  useEffect(() => {
    if (!GA_ID) return;
    (window as unknown as Record<string, boolean>)[`ga-disable-${GA_ID}`] = inArea;
  }, [inArea]);

  useEffect(() => {
    if (process.env.NODE_ENV === "development" && window.parent !== window) return;
    const check = () => setEnabled(getConsent() === "granted");
    check();
    window.addEventListener(CONSENT_CHANGE_EVENT, check);
    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, check);
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV === "development" && enabled && !inArea) localMetric("page_view");
  }, [enabled, inArea, pathname]);

  if (process.env.NODE_ENV === "development" || !GA_ID || !enabled || inArea) return null;
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
      />
      <Script id="ga4" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('consent', 'default', {
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'granted'
});
gtag('js', new Date());
gtag('config', '${GA_ID}', { anonymize_ip: true });`}
      </Script>
    </>
  );
}

function localMetric(event: string) {
  if (window.parent !== window || location.hostname !== "localhost" || getConsent() !== "granted" ||
      /^\/[a-z]{2}\/(area|privato|proof)(\/|$)/.test(location.pathname)) return;
  void fetch("/api/studio", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "metric", event }), keepalive: true,
  }).catch(() => {});
}

/** Helper per eventi GA4 dai client component (CTA, form, gallery). */
export function trackEvent(name: string, params?: Record<string, string>) {
  if (typeof window === "undefined") return;
  if (process.env.NODE_ENV === "development") return localMetric(name);
  const w = window as unknown as { gtag?: (...args: unknown[]) => void };
  w.gtag?.("event", name, params);
}
