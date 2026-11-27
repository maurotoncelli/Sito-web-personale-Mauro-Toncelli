"use client";

import { useCallback, useEffect, useState } from "react";
import type { AreaMessages } from "@/i18n/area/it";
import type { AreaAuth } from "./api";
import { DownloadButton } from "./DownloadButton";

export type GalleryItem = {
  id: string;
  name: string;
  kind: "image" | "video";
  /** Miniatura (per i video: fotogramma di copertina). */
  thumb: string;
  /** Bloccata: anteprima con filigrana. Sbloccata: versione per il web. */
  view: string;
  hasWeb: boolean;
  hasFull: boolean;
};

/**
 * Griglia di una consegna con visualizzatore a tutto schermo.
 * Bloccata: si guardano le anteprime con filigrana. Sbloccata: nel
 * visualizzatore compaiono i due download, «per il web» e «dimensione intera».
 */
export function DeliveryGallery({
  auth,
  deliveryId,
  unlocked,
  items,
  t,
  common,
}: {
  auth: AreaAuth;
  deliveryId: string;
  unlocked: boolean;
  items: GalleryItem[];
  t: AreaMessages["files"];
  common: { close: string; previous: string; next: string };
}) {
  const [index, setIndex] = useState<number | null>(null);
  const current = index === null ? null : items[index];

  const step = useCallback(
    (delta: number) =>
      setIndex((i) => (i === null ? i : (i + delta + items.length) % items.length)),
    [items.length]
  );

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIndex(null);
      // In una pagina da destra a sinistra le frecce restano legate al verso
      // dello schermo: destra = elemento successivo nella griglia visiva.
      const rtl = document.documentElement.dir === "rtl";
      if (e.key === "ArrowRight") step(rtl ? -1 : 1);
      if (e.key === "ArrowLeft") step(rtl ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [index, step]);

  return (
    <>
      <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:gap-2 lg:grid-cols-6">
        {items.map((item, i) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-label={t.open.replace("{name}", item.name)}
              className="group relative block aspect-square w-full overflow-hidden bg-surface"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- indirizzi firmati e temporanei: next/image non serve */}
              <img
                src={item.thumb}
                alt={item.name}
                loading="lazy"
                decoding="async"
                draggable={false}
                onContextMenu={unlocked ? undefined : (e) => e.preventDefault()}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
              {item.kind === "video" && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                  <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
                    <circle cx="22" cy="22" r="21" fill="none" stroke="#fff" strokeWidth="1.5" />
                    <path d="M18 14.5v15l12-7.5z" fill="#fff" />
                  </svg>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>

      {current && index !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={current.name}
          className="fixed inset-0 z-[100] flex flex-col bg-black/95 text-white"
        >
          <div className="flex items-center justify-between gap-4 px-4 py-3 md:px-6">
            <p className="min-w-0 truncate text-sm text-white/70">
              <span dir="ltr">
                {index + 1} / {items.length}
              </span>
              <span className="mx-2">·</span>
              <span dir="ltr">{current.name}</span>
            </p>
            <button
              type="button"
              onClick={() => setIndex(null)}
              className="shrink-0 text-[13px] font-medium tracking-[0.15em] uppercase text-white/80 hover:text-white"
            >
              {common.close}
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 md:px-16">
            {current.kind === "video" ? (
              <video
                key={current.id}
                src={current.view}
                poster={current.thumb}
                controls
                playsInline
                controlsList={unlocked ? undefined : "nodownload"}
                onContextMenu={unlocked ? undefined : (e) => e.preventDefault()}
                className="max-h-full max-w-full"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- indirizzi firmati e temporanei
              <img
                key={current.id}
                src={current.view}
                alt={current.name}
                draggable={false}
                onContextMenu={unlocked ? undefined : (e) => e.preventDefault()}
                className="max-h-full max-w-full object-contain"
              />
            )}
            {items.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label={common.previous}
                  className="absolute start-1 top-1/2 -translate-y-1/2 p-3 text-3xl text-white/70 hover:text-white md:start-4"
                >
                  <span aria-hidden="true" className="inline-block rtl:rotate-180">
                    ‹
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label={common.next}
                  className="absolute end-1 top-1/2 -translate-y-1/2 p-3 text-3xl text-white/70 hover:text-white md:end-4"
                >
                  <span aria-hidden="true" className="inline-block rtl:rotate-180">
                    ›
                  </span>
                </button>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-4">
            {unlocked ? (
              <>
                {current.hasWeb && (
                  <DownloadButton
                    key={`${current.id}-web`}
                    auth={auth}
                    request={{ deliveryId, itemId: current.id, variant: "web" }}
                    label={`${t.download} · ${t.web}`}
                    busyLabel={t.preparing}
                    errorLabel={t.error}
                    variant="light"
                  />
                )}
                {current.hasFull && (
                  <DownloadButton
                    key={`${current.id}-full`}
                    auth={auth}
                    request={{ deliveryId, itemId: current.id, variant: "full" }}
                    label={`${t.download} · ${t.full}`}
                    busyLabel={t.preparing}
                    errorLabel={t.error}
                    variant="light"
                  />
                )}
              </>
            ) : (
              <p className="text-sm text-white/60">{t.watermark}</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
