"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ShowcaseMessages } from "@/i18n/showcase";

export type ShowcaseFilmView = {
  id: string;
  title: string;
  place: string;
  duration: string;
  poster: string;
};

export type ShowcasePhotoView = {
  id: string;
  thumb: string;
  view: string;
  width: number;
  height: number;
  alt?: string;
  /** true = foto già pubblica del sito (in public/), servita da next/image. */
  site?: boolean;
};

export type ShowcaseGalleryView = {
  id: string;
  eyebrow: string;
  title: string;
  intro: string;
  photos: ShowcasePhotoView[];
};

/**
 * Lettore a schermo intero per un film della vetrina privata.
 * L'indirizzo MP4 non sta nella pagina: viene richiesto a /api/area/s/<token>/play
 * solo quando si apre il film, e si rinnova da solo se scade durante la visione.
 */
function FilmModal({
  token,
  film,
  t,
  closeLabel,
  onClose,
}: {
  token: string;
  film: ShowcaseFilmView;
  t: ShowcaseMessages;
  closeLabel: string;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<"busy" | "ready" | "error">("busy");
  const position = useRef(0);
  const resumeAt = useRef<number | null>(null);
  const failedAt = useRef<number | null>(null);
  const expiresAt = useRef(0);
  const requesting = useRef(false);

  const fetchPlayUrl = useCallback(
    async (signal?: AbortSignal) => {
      const res = await fetch(`/api/area/s/${token}/play`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoId: film.id }),
        signal,
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; expires?: number };
      if (!res.ok || !data.url) throw new Error(`http-${res.status}`);
      return {
        url: data.url,
        expiresMs: Math.max(60, (data.expires ?? 3600) - 300) * 1000,
      };
    },
    [token, film.id]
  );

  const request = useCallback(async () => {
    if (requesting.current) return;
    requesting.current = true;
    setState("busy");
    try {
      const { url: nextUrl, expiresMs } = await fetchPlayUrl();
      expiresAt.current = Date.now() + expiresMs;
      setUrl(nextUrl);
      setState("ready");
    } catch {
      setUrl(null);
      setState("error");
    } finally {
      requesting.current = false;
    }
  }, [fetchPlayUrl]);

  useEffect(() => {
    const ctrl = new AbortController();
    requesting.current = true;
    fetchPlayUrl(ctrl.signal)
      .then(({ url: nextUrl, expiresMs }) => {
        if (ctrl.signal.aborted) return;
        expiresAt.current = Date.now() + expiresMs;
        setUrl(nextUrl);
        setState("ready");
      })
      .catch(() => {
        if (ctrl.signal.aborted) return;
        setUrl(null);
        setState("error");
      })
      .finally(() => {
        if (!ctrl.signal.aborted) requesting.current = false;
      });
    return () => {
      ctrl.abort();
      requesting.current = false;
    };
  }, [fetchPlayUrl]);

  useEffect(() => {
    if (url) video.current?.play().catch(() => {});
  }, [url]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  function renewIfExpired() {
    const el = video.current;
    if (!el || !url || Date.now() < expiresAt.current) return;
    resumeAt.current = el.currentTime || position.current;
    void request();
  }

  function onError() {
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={film.title}
      className="fixed inset-0 z-[100] flex flex-col bg-black/95 text-white"
    >
      <div className="flex items-center justify-between gap-4 px-4 py-3 md:px-8">
        <p className="min-w-0 truncate text-sm text-white/75">
          <span className="font-medium text-white">{film.title}</span>
          {film.place && (
            <>
              <span className="mx-2 opacity-40">·</span>
              <span>{film.place}</span>
            </>
          )}
          <span className="mx-2 opacity-40">·</span>
          <span dir="ltr">{film.duration}</span>
        </p>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 text-[13px] font-medium tracking-[0.15em] uppercase text-white/80 hover:text-white"
        >
          {closeLabel}
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-6 md:px-12">
        <div className="relative flex h-full w-full max-w-6xl items-center justify-center">
          <video
            ref={video}
            src={url ?? undefined}
            poster={film.poster}
            controls={Boolean(url)}
            playsInline
            preload="none"
            controlsList="nodownload"
            onContextMenu={(e) => e.preventDefault()}
            onLoadedMetadata={(e) => {
              const at = resumeAt.current;
              resumeAt.current = null;
              if (at) {
                e.currentTarget.currentTime = at;
                e.currentTarget.play().catch(() => {});
              }
            }}
            onTimeUpdate={(e) => {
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
            className="max-h-full max-w-full bg-black"
          />

          {state === "busy" && !url && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40">
              <p className="text-[13px] font-medium tracking-[0.15em] uppercase text-white">
                {t.loadingFilm}
              </p>
            </div>
          )}

          {state === "error" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/75 px-4 text-center">
              <p role="alert" className="text-sm text-white/85">
                {t.filmError}
              </p>
              <button
                type="button"
                onClick={() => {
                  failedAt.current = null;
                  void request();
                }}
                className="border border-white/70 px-6 py-2.5 text-[12px] font-medium tracking-[0.15em] uppercase text-white transition-colors hover:bg-white hover:text-black"
              >
                {t.retry}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Vetrina privata matrimoni: film completi (caricati solo al play) +
 * una o più gallery fotografiche in griglia masonry con lightbox.
 */
export function PrivateShowcase({
  token,
  films,
  galleries,
  t,
  common,
}: {
  token: string;
  films: ShowcaseFilmView[];
  galleries: ShowcaseGalleryView[];
  t: ShowcaseMessages;
  common: { close: string; previous: string; next: string };
}) {
  const [activeFilm, setActiveFilm] = useState<ShowcaseFilmView | null>(null);
  // Foto aperta: quale gallery e quale posizione al suo interno.
  const [open, setOpen] = useState<{ gallery: number; index: number } | null>(null);
  const openGallery = open ? galleries[open.gallery] : null;
  const photos = openGallery?.photos ?? [];
  const photoIndex = open ? open.index : null;
  const currentPhoto = open ? photos[open.index] : null;
  const isOpen = open !== null;

  const stepPhoto = useCallback(
    (delta: number) =>
      setOpen((cur) => {
        if (!cur) return cur;
        const n = galleries[cur.gallery]?.photos.length ?? 0;
        return n ? { gallery: cur.gallery, index: (cur.index + delta + n) % n } : cur;
      }),
    [galleries]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      const rtl = document.documentElement.dir === "rtl";
      if (e.key === "ArrowRight") stepPhoto(rtl ? -1 : 1);
      if (e.key === "ArrowLeft") stepPhoto(rtl ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [isOpen, stepPhoto]);

  return (
    <>
      {/* 01 — Film completi */}
      <section className="border-t border-border pt-12 md:pt-16">
        <p className="eyebrow">{t.filmsEyebrow}</p>
        <h2 className="mt-2 text-2xl md:text-3xl">{t.filmsTitle}</h2>
        <p className="mt-3 max-w-2xl text-muted">{t.filmsIntro}</p>

        <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2">
          {films.map((film) => (
            <button
              key={film.id}
              type="button"
              onClick={() => setActiveFilm(film)}
              aria-label={`${t.watchFilm}: ${film.title}`}
              className="group block w-full text-start"
            >
              <div className="relative aspect-video overflow-hidden bg-surface">
                {/* eslint-disable-next-line @next/next/no-img-element -- indirizzo firmato R2 */}
                <img
                  src={film.poster}
                  alt={film.title}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/20 transition-colors duration-300 group-hover:bg-black/35">
                  <svg
                    width="58"
                    height="58"
                    viewBox="0 0 44 44"
                    aria-hidden="true"
                    className="transition-transform duration-300 group-hover:scale-110"
                  >
                    <circle cx="22" cy="22" r="21" fill="none" stroke="#fff" strokeWidth="1.5" />
                    <path d="M18 14.5v15l12-7.5z" fill="#fff" />
                  </svg>
                </span>
                <span
                  dir="ltr"
                  className="absolute end-3 bottom-3 bg-black/75 px-2.5 py-1 text-[11px] font-medium tracking-[0.12em] text-white"
                >
                  {film.duration}
                </span>
              </div>

              <div className="mt-3 flex items-baseline justify-between gap-3">
                <h3 className="text-base font-medium leading-snug">{film.title}</h3>
                {film.place && (
                  <span className="shrink-0 text-xs tracking-[0.1em] uppercase text-muted">
                    {film.place}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 02, 03… — Gallery fotografiche */}
      {galleries.map(
        (gallery, g) =>
          gallery.photos.length > 0 && (
            <section
              key={gallery.id}
              className="mt-20 border-t border-border pt-12 md:mt-24 md:pt-16"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <p className="eyebrow">{gallery.eyebrow}</p>
                  <h2 className="mt-2 text-2xl md:text-3xl">{gallery.title}</h2>
                </div>
                <p className="text-sm text-muted">
                  {t.photosCount.replace("{n}", String(gallery.photos.length))}
                </p>
              </div>
              <p className="mt-3 max-w-2xl text-muted">{gallery.intro}</p>

              <div className="mt-8 columns-1 gap-3 sm:columns-2 lg:columns-3">
                {gallery.photos.map((photo, i) => (
                  <div key={photo.id} className="mb-3 break-inside-avoid">
                    <button
                      type="button"
                      onClick={() => setOpen({ gallery: g, index: i })}
                      aria-label={`${gallery.title} — ${t.openPhoto.replace("{n}", String(i + 1))}`}
                      className="group block w-full cursor-zoom-in overflow-hidden bg-surface"
                    >
                      {photo.site ? (
                        <Image
                          src={photo.thumb}
                          alt={photo.alt || `${gallery.title} — ${i + 1}`}
                          width={photo.width}
                          height={photo.height}
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          draggable={false}
                          onContextMenu={(e) => e.preventDefault()}
                          className="h-auto w-full transition-transform duration-500 group-hover:scale-[1.02]"
                        />
                      ) : (
                        /* eslint-disable-next-line @next/next/no-img-element -- indirizzo firmato R2 */
                        <img
                          src={photo.thumb}
                          alt={photo.alt || `${gallery.title} — ${i + 1}`}
                          width={photo.width}
                          height={photo.height}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          onContextMenu={(e) => e.preventDefault()}
                          className="h-auto w-full transition-transform duration-500 group-hover:scale-[1.02]"
                        />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )
      )}

      {/* Cinema modal per i film */}
      {activeFilm && (
        <FilmModal
          key={activeFilm.id}
          token={token}
          film={activeFilm}
          t={t}
          closeLabel={common.close}
          onClose={() => setActiveFilm(null)}
        />
      )}

      {/* Lightbox per le foto */}
      {currentPhoto && openGallery && photoIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${openGallery.title} ${photoIndex + 1} / ${photos.length}`}
          className="fixed inset-0 z-[100] flex flex-col bg-black/95 text-white"
        >
          <div className="flex items-center justify-between gap-4 px-4 py-3 md:px-8">
            <p className="text-sm text-white/75">
              <span dir="ltr">
                {photoIndex + 1} / {photos.length}
              </span>
              <span className="mx-2 opacity-40">·</span>
              <span>{openGallery.title}</span>
            </p>
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="shrink-0 text-[13px] font-medium tracking-[0.15em] uppercase text-white/80 hover:text-white"
            >
              {common.close}
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-6 md:px-16">
            {currentPhoto.site ? (
              <Image
                key={currentPhoto.id}
                src={currentPhoto.view}
                alt={currentPhoto.alt || `${openGallery.title} — ${photoIndex + 1}`}
                width={currentPhoto.width}
                height={currentPhoto.height}
                sizes="100vw"
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                className="h-auto max-h-full w-auto max-w-full object-contain"
              />
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element -- indirizzo firmato R2 */
              <img
                key={currentPhoto.id}
                src={currentPhoto.view}
                alt={currentPhoto.alt || `${openGallery.title} — ${photoIndex + 1}`}
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                className="max-h-full max-w-full object-contain"
              />
            )}
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => stepPhoto(-1)}
                  aria-label={common.previous}
                  className="absolute start-1 top-1/2 -translate-y-1/2 p-3 text-3xl text-white/70 hover:text-white md:start-4"
                >
                  <span aria-hidden="true" className="inline-block rtl:rotate-180">
                    ‹
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => stepPhoto(1)}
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
        </div>
      )}
    </>
  );
}
