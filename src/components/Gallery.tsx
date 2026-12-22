"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GalleryItem } from "@/data/gallery-items";
import { edition, photoAlt, type Edition } from "@/data/editorial";
import type { Messages } from "@/i18n";
import { trackEvent } from "./Analytics";
import { ServiceCarousel, type CarouselLinks } from "./ServiceCarousel";
import { ZoomPhoto } from "./ZoomPhoto";

/**
 * Gallery unificata foto+video (blueprint §5): stessa griglia masonry,
 * i video hanno il badge play e si aprono a schermo intero con audio
 * e controlli nativi.
 */
export function Gallery({
  items: originals,
  album,
  label,
  common,
  carousel,
}: {
  items: GalleryItem[];
  album: string;
  label: string;
  common: Pick<Messages["common"], "openImage" | "close" | "previous" | "next" | "playVideo" | "thumbnails" | "filmstrip" | "zoomIn" | "zoomOut">;
  carousel?: CarouselLinks;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const [preview, setPreview] = useState<Edition["albums"] | null>(null);
  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || window.parent === window) return;
    const update = (e: Event) => {
      const albums = (e as CustomEvent<Edition["albums"]>).detail;
      setPreview(albums);
      setActive((i) => Math.min(i, (albums[album]?.length ?? originals.length) - 1));
      setOpen(null);
    };
    window.addEventListener("studio:albums", update);
    window.dispatchEvent(new Event("studio:ready"));
    return () => window.removeEventListener("studio:albums", update);
  }, [album, originals.length]);
  const photos = (preview ?? edition.albums)[album];
  const frames = photos?.map((photo) => ({ ...photo, kind: "photo" as const }));
  const videos = originals.filter((item) => item.kind === "video");
  const { locale } = useParams<{ locale: string }>();
  const sequence = !frames ? originals : carousel ? [...frames, ...videos] : [...videos, ...frames];
  const items = edition.media ? sequence.map((item) => item.kind === "photo"
    ? { ...item, title: photoAlt(item.src, locale, item.title ?? "") } : item) : sequence;
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<React.Touch | null>(null);
  const visible = open !== null;

  function close() {
    dialog.current?.close();
    if (carousel && open !== null) setActive(open);
    setOpen(null);
  }
  const step = useCallback(
    (dir: 1 | -1) =>
      setOpen((cur) => (cur === null ? null : (cur + dir + items.length) % items.length)),
    [items.length]
  );

  useEffect(() => {
    if (!visible) return;
    const modal = dialog.current!;
    modal.showModal();
    const rtl = modal.matches(":dir(rtl)");
    const overflow = document.body.style.overflow;
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLVideoElement) return;
      if (e.key === "ArrowRight") step(rtl ? -1 : 1);
      if (e.key === "ArrowLeft") step(rtl ? 1 : -1);
    }
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      modal.close();
      document.body.style.overflow = overflow;
    };
  }, [visible, step]);

  const current = open !== null ? items[open] : null;

  function show(i: number) {
    setOpen(i);
    trackEvent(items[i].kind === "video" ? "video_play" : "gallery_open", { gallery: label });
  }

  const card = (item: GalleryItem, i: number) => (
    <button
      key={item.src}
      type="button"
      onClick={() => show(i)}
      className={`group block w-full overflow-hidden ${
        item.kind === "video" ? "cursor-pointer" : "cursor-zoom-in"
      }`}
      aria-label={
        item.kind === "video"
          ? `${common.playVideo}: ${item.client} — ${item.title}`
          : `${common.openImage} ${i + 1} / ${items.length}`
      }
    >
      {item.kind === "photo" ? (
        <Image
          data-studio-photo={item.src}
          unoptimized={item.src.startsWith("/api/studio")}
          src={item.src}
          alt={item.title || `${label} ${i + 1}`}
          width={item.width}
          height={item.height}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="h-auto w-full transition-transform duration-500 group-hover:scale-[1.02]"
        />
      ) : (
        <span
          className={`relative block ${
            item.vertical ? "aspect-[9/16]" : "aspect-video"
          }`}
        >
          <Image
            src={item.poster}
            alt={`${item.client} — ${item.title}`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
          <span className="absolute inset-0 bg-black/15 transition-colors group-hover:bg-black/5" />
          <span className="absolute left-1/2 top-1/2 flex size-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/70 bg-black/30 backdrop-blur-sm transition-transform group-hover:scale-110">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="white" aria-hidden>
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
          <span className="absolute bottom-2 left-3 text-[11px] font-medium tracking-[0.15em] uppercase text-white/90">
            {item.client} — {item.title}
          </span>
        </span>
      )}
    </button>
  );

  return (
    <div className="contents" data-studio-album={album}>
      {carousel ? (
        <ServiceCarousel items={items} label={label} common={common} links={carousel} onOpen={show} active={active} select={setActive} />
      ) : (
        <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 [&>button]:mb-4">
          {items.map(card)}
        </div>
      )}

      {current && open !== null && (
        <dialog
          ref={dialog}
          className="fixed inset-0 h-dvh max-h-none w-full max-w-none items-center justify-center overflow-hidden bg-black/95 p-4 open:flex backdrop:bg-transparent"
          aria-label={`${label} ${open + 1} / ${items.length}`}
          onCancel={close}
          onClick={close}
          onTouchStart={(e) => {
            const zoomed = e.target instanceof Element && e.target.closest('[aria-pressed="true"]');
            touch.current = !zoomed && e.touches.length === 1 && current.kind === "photo" ? e.touches[0] : null;
          }}
          onTouchEnd={(e) => {
            const start = touch.current;
            touch.current = null;
            if (!start) return;
            const dx = e.changedTouches[0].clientX - start.clientX;
            const dy = e.changedTouches[0].clientY - start.clientY;
            if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) {
              step((dx < 0) !== e.currentTarget.matches(":dir(rtl)") ? 1 : -1);
            }
          }}
        >
          {current.kind === "photo" && carousel ? (
            <ZoomPhoto key={current.src} photo={current} alt={current.title || `${label} ${open + 1}`} common={common} />
          ) : current.kind === "photo" ? (
            <Image
              src={current.src}
              alt={current.title || `${label} ${open + 1}`}
              width={current.width}
              height={current.height}
              sizes="100vw"
              className="max-h-[90vh] w-auto max-w-full object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <video
              key={current.src}
              src={current.src}
              poster={current.poster}
              controls
              autoPlay
              playsInline
              className={`max-h-[90vh] max-w-full ${current.vertical ? "h-[90vh]" : "w-full max-w-6xl"}`}
              onClick={(e) => e.stopPropagation()}
            />
          )}
          <button
            type="button"
            onClick={close}
            aria-label={common.close}
            className="absolute top-3 right-3 size-12 rounded-full bg-black/35 text-3xl text-white/85 hover:text-white"
          >
            ×
          </button>
          {items.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  step(-1);
                }}
                aria-label={common.previous}
                className="absolute start-3 top-1/2 -translate-y-1/2 rounded-full bg-black/35 p-3 text-2xl text-white/85 hover:text-white rtl:rotate-180"
              >
                ←
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  step(1);
                }}
                aria-label={common.next}
                className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full bg-black/35 p-3 text-2xl text-white/85 hover:text-white rtl:rotate-180"
              >
                →
              </button>
            </>
          )}
          <div
            className="absolute bottom-5 left-1/2 max-w-[min(90vw,40rem)] -translate-x-1/2 px-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            {current.kind === "photo" && current.caption && (
              <p className="text-[13px] leading-relaxed tracking-[0.04em] text-white/80">
                {current.caption}
              </p>
            )}
            <p className="mt-1 text-xs tracking-widest text-white/55">
              {open + 1} / {items.length}
            </p>
          </div>
        </dialog>
      )}
    </div>
  );
}
