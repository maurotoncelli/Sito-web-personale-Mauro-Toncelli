"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { AreaMessages } from "@/i18n/area/it";
import { areaPost, type AreaAuth } from "./api";
import { DownloadButton } from "./DownloadButton";

export type GalleryItem = {
  id: string;
  name: string;
  kind: "image" | "video";
  /** Miniatura (per i video: fotogramma di copertina). */
  thumb: string;
  /**
   * Foto: anteprima con filigrana se bloccata, versione per il web se sbloccata.
   * Video: vuoto. L'indirizzo si chiede a /play quando il cliente preme play.
   */
  view: string;
  hasWeb: boolean;
  hasFull: boolean;
};

/**
 * Un video della consegna. Finché non si preme play c'è solo la copertina:
 * del film non parte nemmeno un byte. Al play si chiede l'indirizzo, che vale
 * qualche ora; se scade a metà visione se ne chiede uno nuovo e si riprende
 * dallo stesso punto.
 */
export function LazyVideo({
  auth,
  deliveryId,
  item,
  unlocked,
  t,
  inline = false,
}: {
  auth: AreaAuth;
  deliveryId: string;
  item: GalleryItem;
  unlocked: boolean;
  t: AreaMessages["files"];
  inline?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<"" | "busy" | "error">("");
  /** Ultimo punto guardato, in secondi. */
  const position = useRef(0);
  /** Punto da cui riprendere dopo un indirizzo nuovo. */
  const resumeAt = useRef<number | null>(null);
  /** Punto dell'ultimo errore: due errori nello stesso punto non si ritentano da soli. */
  const failedAt = useRef<number | null>(null);

  /** Momento in cui l'indirizzo in uso va considerato scaduto. */
  const expiresAt = useRef(0);
  const requesting = useRef(false);

  const request = useCallback(async () => {
    if (requesting.current) return;
    requesting.current = true;
    setState("busy");
    try {
      const res = await areaPost<{ url: string; expires?: number }>(auth, "play", {
            deliveryId,
            itemId: item.id,
          });
      // Cinque minuti di margine sulla durata dichiarata dal server.
      expiresAt.current = Date.now() + Math.max(60, (res.expires ?? 3600) - 300) * 1000;
      setUrl(res.url);
      setState("");
    } catch {
      setUrl(null);
      setState("error");
    } finally {
      requesting.current = false;
    }
  }, [auth, deliveryId, item.id]);

  /**
   * Chiamata quando al lettore serve altro video (salto, ripresa dopo una
   * pausa, attesa di dati). Se l'indirizzo è scaduto se ne chiede uno nuovo
   * subito: Safari, con un indirizzo scaduto, non dà errore e resta fermo.
   */
  function renewIfExpired() {
    const el = video.current;
    if (!el || !url || Date.now() < expiresAt.current) return;
    resumeAt.current = el.currentTime || position.current;
    void request();
  }

  function onError() {
    // Il punto dove il cliente voleva essere: se ha appena spostato il cursore
    // vale quello, non l'ultimo fotogramma visto.
    const at = video.current?.currentTime || position.current;
    resumeAt.current = at;
    if (failedAt.current !== null && Math.abs(at - failedAt.current) < 2) {
      setUrl(null);
      setState("error");
      return;
    }
    failedAt.current = at;
    void request();
  }

  // L'indirizzo è arrivato (o è stato rinnovato): si parte.
  useEffect(() => {
    if (url) video.current?.play().catch(() => {});
  }, [url]);

  function start() {
    failedAt.current = null;
    // Chiamato dentro il tocco, prima che arrivi l'indirizzo: su iPhone Safari
    // lascia partire un video con l'audio solo se il play nasce da un tocco.
    video.current?.play().catch(() => {});
    void request();
  }

  // Il lettore c'è da subito ma senza indirizzo: mostra la copertina e non
  // scarica niente. Occupa tutto lo spazio, così la pagina non salta al play.
  return (
    <div className="relative h-full w-full">
      <video
        ref={video}
        src={url ?? undefined}
        poster={item.thumb}
        controls={Boolean(url)}
        playsInline
        preload="none"
        controlsList={unlocked ? undefined : "nodownload"}
        onContextMenu={unlocked ? undefined : (e) => e.preventDefault()}
        onLoadedMetadata={(e) => {
          const at = resumeAt.current;
          resumeAt.current = null;
          if (at) e.currentTarget.currentTime = at;
        }}
        onTimeUpdate={(e) => {
          // Mentre si ricarica il lettore torna a zero: quel valore non conta.
          if (resumeAt.current === null) position.current = e.currentTarget.currentTime;
        }}
        onSeeking={(e) => {
          if (resumeAt.current === null) position.current = e.currentTarget.currentTime;
          renewIfExpired();
        }}
        onPlay={renewIfExpired}
        onWaiting={renewIfExpired}
        onStalled={renewIfExpired}
        onError={url ? onError : undefined}
        className="h-full w-full"
      />
      {!url && (
        <button
          type="button"
          onClick={start}
          disabled={state === "busy"}
          className={`group absolute inset-0 flex cursor-pointer items-center p-4 text-center focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white disabled:cursor-wait ${
            inline ? "items-end justify-start gap-3 bg-linear-to-t from-black/80 to-transparent to-40% sm:p-6" :
              "flex-col justify-center gap-4 bg-black/30"
          }`}
        >
          <svg
            width="72"
            height="72"
            viewBox="0 0 44 44"
            aria-hidden="true"
            className={`${inline ? "size-10 sm:size-12" : ""} shrink-0 transition-transform duration-300 group-hover:scale-110`}
          >
            <circle cx="22" cy="22" r="21" fill="none" stroke="#fff" strokeWidth="1.5" />
            <path d="M18 14.5v15l12-7.5z" fill="#fff" />
          </svg>
          <span
            role={state === "error" ? "alert" : undefined}
            className={`text-[13px] font-medium tracking-[0.15em] uppercase text-white ${inline ? "flex min-h-10 items-center sm:min-h-12" : ""}`}
          >
            {state === "busy" ? t.playLoading : state === "error" ? t.playError : t.play}
          </span>
        </button>
      )}
    </div>
  );
}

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
      <ul className={`grid gap-1.5 md:gap-2 ${
        items.length === 1 ? "grid-cols-1" : items.length < 4 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
      }`}>
        {items.map((item, i) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-label={t.open.replace("{name}", item.name)}
              className={`group relative block w-full overflow-hidden bg-surface ${items.length === 1 ? "aspect-video" : "aspect-square"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- indirizzi firmati e temporanei: next/image non serve */}
              <img
                src={item.thumb}
                alt={item.name}
                loading="lazy"
                decoding="async"
                draggable={false}
                onContextMenu={unlocked ? undefined : (e) => e.preventDefault()}
                className={`h-full w-full transition-transform duration-500 group-hover:scale-[1.04] ${items.length === 1 ? "object-contain" : "object-cover"}`}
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
              <LazyVideo
                key={current.id}
                auth={auth}
                deliveryId={deliveryId}
                item={current}
                unlocked={unlocked}
                t={t}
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
