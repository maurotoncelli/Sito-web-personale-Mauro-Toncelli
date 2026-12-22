"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { VideoItem } from "@/data/videos";
import { trackEvent } from "./Analytics";

/**
 * Griglia video del portfolio: anteprime brevi mute in AUTOPLAY quando entrano
 * nello schermo (clip ~4s, <400KB), click → lightbox con video completo e
 * audio. Con prefers-reduced-motion si torna al poster statico.
 */
export function AutoPreview({ video, className, hero = false }: { video: VideoItem; className: string; hero?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);

  // Play solo quando visibile (risparmia batteria/banda su liste lunghe)
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const update = () => {
      if (!visible || reduced.matches || document.hidden) {
        el.pause();
        return;
      }
      if (!el.hasAttribute("src")) el.src = video.preview;
      if (!el.ended) el.play().catch(() => {});
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.35;
      update();
    }, { threshold: 0.35 });
    io.observe(el);
    reduced.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      io.disconnect();
      el.pause();
      reduced.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [video.preview]);

  return (
    <video
      ref={ref}
      poster={hero ? undefined : video.poster}
      muted
      loop={!hero}
      playsInline
      preload="none"
      onPlaying={hero ? (e) => { e.currentTarget.style.opacity = "1"; } : undefined}
      onEnded={hero ? (e) => { e.currentTarget.style.opacity = "0"; } : undefined}
      className={className}
      aria-hidden
    />
  );
}
export function VideoShowcase({
  videos,
  playLabel,
  closeLabel,
  service = false,
}: {
  videos: VideoItem[];
  playLabel: string;
  closeLabel: string;
  service?: boolean;
}) {
  const [open, setOpen] = useState<VideoItem | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!open) return;
    const modal = dialog.current!;
    modal.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      modal.close();
      document.body.style.overflow = overflow;
    };
  }, [open]);

  const horizontal = videos.filter((v) => !v.vertical);
  const vertical = videos.filter((v) => v.vertical);

  const card = (video: VideoItem) => (
    <button
      key={video.src}
      type="button"
      onClick={() => {
        setOpen(video);
        trackEvent("video_play", { video: `${video.client} — ${video.title}` });
      }}
      className="group block w-full cursor-pointer text-start"
      aria-label={`${playLabel}: ${video.client} — ${video.title}`}
    >
      <div className={`relative overflow-hidden ${video.vertical ? "aspect-[9/16]" : "aspect-video"}`}>
        {service ? (
          <Image
            src={video.poster}
            alt={`${video.client} — ${video.title}`}
            fill
            sizes={video.vertical ? "(max-width: 768px) 50vw, 35vw" : "(max-width: 768px) 100vw, 60vw"}
            className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          />
        ) : (
          <AutoPreview
            video={video}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
          />
        )}
        <span className="absolute inset-0 bg-black/15 transition-colors group-hover:bg-black/5" />
        <span className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/70 bg-black/30 backdrop-blur-sm transition-transform group-hover:scale-110">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="white" aria-hidden>
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      </div>
      <p className="mt-2 text-[13px] font-medium tracking-[0.1em] uppercase">{video.client}</p>
      <p className="text-sm text-muted">{video.title}</p>
    </button>
  );

  return (
    <>
      {service && horizontal.length > 0 && vertical.length > 0 ? (
        <div className={`grid items-start gap-5 md:gap-8 ${
          horizontal.length > 1 ? "md:grid-cols-[1fr_0.7fr]" : "md:grid-cols-[1.5fr_1fr]"
        }`}>
          <div className="grid gap-6">{horizontal.map(card)}</div>
          <div className={vertical.length === 1 ? "mx-auto w-2/3 md:w-full" : "grid grid-cols-2 gap-4"}>
            {vertical.map(card)}
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2">{horizontal.map(card)}</div>
          {vertical.length > 0 && (
            <div className="mt-6 grid grid-cols-2 gap-6 md:grid-cols-4">{vertical.map(card)}</div>
          )}
        </>
      )}

      {open && (
        <dialog
          ref={dialog}
          className="fixed inset-0 h-dvh max-h-none w-full max-w-none items-center justify-center bg-black/95 p-4 open:flex backdrop:bg-transparent"
          aria-label={`${open.client} — ${open.title}`}
          onCancel={() => setOpen(null)}
          onClick={() => setOpen(null)}
        >
          <video
            src={open.src}
            poster={open.poster}
            controls
            autoPlay
            playsInline
            className={`max-h-[90vh] max-w-full ${open.vertical ? "h-[90vh]" : "w-full max-w-6xl"}`}
            onClick={(e) => e.stopPropagation()}
          />
          <button
            type="button"
            onClick={() => setOpen(null)}
            aria-label={closeLabel}
            className="absolute top-3 right-3 size-12 rounded-full bg-black/35 text-3xl text-white/85 hover:text-white"
          >
            ×
          </button>
        </dialog>
      )}
    </>
  );
}
