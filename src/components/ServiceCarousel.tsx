"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { GalleryItem } from "@/data/gallery-items";
import type { Messages } from "@/i18n";
import { useFilmstrip } from "./useFilmstrip";

export type CarouselLinks = {
  heading: string;
  href: string;
  linkLabel: string;
};

const number = (n: number) => String(n).padStart(2, "0");

export function ServiceCarousel({
  items, label, common, links, onOpen, active, select,
}: {
  items: GalleryItem[];
  label: string;
  common: Pick<Messages["common"], "previous" | "next" | "openImage" | "playVideo" | "thumbnails" | "filmstrip">;
  links: CarouselLinks;
  onOpen: (index: number) => void;
  active: number;
  select: (index: number) => void;
}) {
  const [overview, setOverview] = useState(false);
  const rail = useFilmstrip(active, select, items.length, overview);
  const ratios = items.map((item) =>
    item.kind === "photo" ? item.width / item.height : item.vertical ? 9 / 16 : 16 / 9
  );
  // Altezza stabile durante lo swipe, adattata alle serie di ritratti e ai panorami.
  const mobileHeight = ratios.every((r) => r <= 1) ? 116 : ratios.every((r) => r > 1) ? 59 : 80;
  const height = `min(74svh, ${mobileHeight}vw)`;

  function go(index: number) {
    const track = rail.current;
    const target = track?.children[index];
    if (!track || !(target instanceof HTMLButtonElement)) return;
    select(index);
    if (overview) {
      setOverview(false);
      requestAnimationFrame(() => target.focus({ preventScroll: true }));
    }
  }

  return (
    <section
      id="lavori"
      aria-label={`${links.heading} — ${label}`}
      className="scroll-mt-20 py-10 md:py-14"
      onKeyDown={(e) => {
        if (overview && e.key === "Escape") go(active);
        if (overview) return;
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const next = (e.key === "ArrowRight") !== e.currentTarget.matches(":dir(rtl)");
        go(active + (next ? 1 : -1));
      }}
    >
      <div className="mx-auto mb-3 flex max-w-[1400px] flex-wrap items-center justify-between gap-x-2 px-5 md:px-8">
        <h2 className="eyebrow">{links.heading}</h2>
        {items.length > 1 && (
          <div className="ms-auto flex shrink-0 items-center">
            <button
              type="button"
              aria-label={overview ? common.filmstrip : common.thumbnails}
              title={overview ? common.filmstrip : common.thumbnails}
              aria-expanded={overview}
              onClick={() => setOverview(!overview)}
              className="grid size-11 cursor-pointer place-items-center rounded-full transition-colors hover:bg-surface"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden>
                <path d={overview
                  ? "M0 3h3v12H0zM5 3h8v12H5zM15 3h3v12h-3z"
                  : "M0 0h7v7H0zM11 0h7v7h-7zM0 11h7v7H0zM11 11h7v7h-7z"} />
              </svg>
            </button>
            <span dir="ltr" aria-live="polite" aria-atomic className="mx-3 text-sm tracking-widest tabular-nums">
              {number(active + 1)} <span className="text-muted">/ {number(items.length)}</span>
            </span>
            {([-1, 1] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                aria-label={dir < 0 ? common.previous : common.next}
                disabled={overview || !items[active + dir]}
                onClick={() => go(active + dir)}
                className="grid size-11 cursor-pointer place-items-center rounded-full transition-colors hover:bg-surface disabled:cursor-default disabled:opacity-25 rtl:rotate-180"
              >
                <svg width="26" height="18" viewBox="0 0 26 18" fill="none" stroke="currentColor" aria-hidden className={dir < 0 ? "rotate-180" : ""}>
                  <path d="M1 9h23m-8-8 8 8-8 8" />
                </svg>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="relative overflow-clip">
        <div
          ref={rail}
          inert={overview}
          className={`relative flex touch-pan-y touch-pinch-zoom items-center gap-1.5 select-none md:gap-2 data-dragging:[&>button]:cursor-grabbing ${overview ? "invisible" : ""}`}
        >
          {items.map((item, i) => {
            const width = `min(91vw, ${height} * ${ratios[i]})`;
            return (
              <button
                type="button"
                key={item.src}
                tabIndex={active === i ? 0 : -1}
                aria-current={active === i}
                onClick={() => active === i ? onOpen(i) : go(i)}
                aria-label={item.kind === "video" ? `${common.playVideo}: ${item.client} — ${item.title}` : `${common.openImage} ${i + 1} / ${items.length}`}
                style={{
                  width,
                  aspectRatio: ratios[i],
                  marginInlineStart: i === 0 ? `calc((100% - ${width}) / 2)` : undefined,
                }}
                className={`relative shrink-0 bg-surface focus-visible:outline-offset-[-4px] ${
                  i === active ? item.kind === "photo" ? "cursor-zoom-in" : "cursor-pointer" : "cursor-grab"
                }`}
              >
                <Image
                  data-studio-photo={item.kind === "photo" ? item.src : undefined}
                  unoptimized={item.kind === "photo" && item.src.startsWith("/api/studio")}
                  src={item.kind === "photo" ? item.src : item.poster}
                  alt={item.kind === "photo" ? item.title || `${label} ${i + 1}` : `${item.client} — ${item.title}`}
                  fill
                  draggable={false}
                  sizes={ratios[i] < 1 ? "(max-width: 768px) 91vw, 55vh" : "91vw"}
                  className="pointer-events-none object-contain"
                />
                {item.kind === "video" && (
                  <span className="absolute inset-0 m-auto grid size-16 place-items-center rounded-full border border-white/80 bg-black/30">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="white" aria-hidden>
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {overview && (
          <div className="absolute inset-0 mx-auto grid max-w-[1400px] auto-rows-[minmax(40px,auto)] grid-cols-4 content-center-safe gap-2 overflow-y-auto px-5 py-1 transition-opacity duration-300 starting:opacity-0 max-[360px]:gap-1.5 sm:grid-cols-5 md:gap-4 md:px-8 lg:grid-cols-6">
            {items.map((item, i) => (
              <button
                key={item.src}
                type="button"
                aria-current={active === i}
                aria-label={item.kind === "photo" ? `${common.openImage} ${i + 1} / ${items.length}` : item.title}
                onClick={() => go(i)}
                className="relative aspect-[3/2] max-h-full min-h-0 w-full cursor-pointer bg-surface transition-opacity hover:opacity-80 aria-current:outline aria-current:outline-offset-2"
              >
                <Image fill unoptimized={item.kind === "photo" && item.src.startsWith("/api/studio")} src={item.kind === "photo" ? item.src : item.poster} alt="" sizes="(max-width: 640px) 25vw, 220px" className="object-cover" />
                {item.kind === "video" && <span aria-hidden className="absolute inset-0 grid place-items-center bg-black/25 text-white">▶</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-6 text-center">
        <Link href={links.href} className="inline-block border-b border-foreground/40 pb-0.5 text-[13px] font-medium tracking-[0.2em] uppercase hover:border-foreground">
          {links.linkLabel}
        </Link>
      </div>
    </section>
  );
}
