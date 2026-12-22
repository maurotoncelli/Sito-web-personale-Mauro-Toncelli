"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import type { GalleryItem } from "@/data/gallery-items";
import type { Messages } from "@/i18n";

export type CarouselLinks = {
  heading: string;
  href: string;
  linkLabel: string;
};

const number = (n: number) => String(n).padStart(2, "0");

export function ServiceCarousel({
  items, label, common, links, onOpen,
}: {
  items: GalleryItem[];
  label: string;
  common: Pick<Messages["common"], "previous" | "next" | "openImage" | "playVideo">;
  links: CarouselLinks;
  onOpen: (index: number) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const ratios = items.map((item) =>
    item.kind === "photo" ? item.width / item.height : item.vertical ? 9 / 16 : 16 / 9
  );
  // Altezza stabile durante lo swipe, adattata alle serie di ritratti e ai panorami.
  const mobileHeight = ratios.every((r) => r <= 1) ? 116 : ratios.every((r) => r > 1) ? 59 : 80;
  const height = `min(76svh, ${mobileHeight}vw)`;

  function go(index: number) {
    const el = rail.current;
    const slide = el?.children[index];
    if (!el || !slide) return;
    if (el.contains(document.activeElement) && slide instanceof HTMLElement) {
      slide.focus({ preventScroll: true });
    }
    const rect = slide.getBoundingClientRect();
    el.scrollBy({
      left: rect.left + rect.width / 2 - el.getBoundingClientRect().left - el.clientWidth / 2,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  function syncIndex() {
    const el = rail.current;
    if (!el) return;
    const center = el.getBoundingClientRect().left + el.clientWidth / 2;
    let closest = 0, distance = Infinity;
    Array.from(el.children).forEach((child, i) => {
      const rect = child.getBoundingClientRect();
      const delta = Math.abs(rect.left + rect.width / 2 - center);
      if (delta < distance) {
        closest = i;
        distance = delta;
      }
    });
    setActive(closest);
  }

  return (
    <section
      id="lavori"
      aria-label={`${links.heading} — ${label}`}
      className="scroll-mt-20 py-10 md:py-14"
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const next = (e.key === "ArrowRight") !== e.currentTarget.matches(":dir(rtl)");
        go(active + (next ? 1 : -1));
      }}
    >
      <div className="mx-auto mb-4 flex max-w-[1400px] items-center justify-between gap-3 px-5 md:px-8">
        <h2 className="eyebrow">{links.heading}</h2>
        {items.length > 1 && (
          <div className="flex shrink-0 items-center">
            <span dir="ltr" aria-live="polite" aria-atomic className="mx-3 text-sm tracking-widest tabular-nums">
              {number(active + 1)} <span className="text-muted">/ {number(items.length)}</span>
            </span>
            {([-1, 1] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                aria-label={dir < 0 ? common.previous : common.next}
                disabled={!items[active + dir]}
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
      <div
        ref={rail}
        onScroll={syncIndex}
        className="flex snap-x snap-mandatory items-center gap-2 overflow-x-auto overscroll-x-contain [scrollbar-width:none] md:gap-4 [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item, i) => {
          const width = `min(86vw, ${height} * ${ratios[i]})`;
          const margin = `calc((100% - ${width}) / 2)`;
          return (
            <button
              type="button"
              key={item.src}
              tabIndex={active === i ? 0 : -1}
              onClick={() => active === i ? onOpen(i) : go(i)}
              aria-label={item.kind === "video" ? `${common.playVideo}: ${item.client} — ${item.title}` : `${common.openImage} ${i + 1} / ${items.length}`}
              style={{
                width,
                aspectRatio: ratios[i],
                marginInlineStart: i === 0 ? margin : undefined,
                marginInlineEnd: i === items.length - 1 ? margin : undefined,
              }}
              className={`relative shrink-0 snap-center cursor-pointer bg-surface transition-opacity duration-500 focus-visible:outline-offset-[-4px] ${
                i === active ? item.kind === "photo" ? "cursor-zoom-in" : "" : "opacity-55 hover:opacity-90"
              }`}
            >
              <Image
                src={item.kind === "photo" ? item.src : item.poster}
                alt={item.kind === "photo" ? item.title || `${label} ${i + 1}` : `${item.client} — ${item.title}`}
                fill
                sizes={ratios[i] < 1 ? "(max-width: 768px) 86vw, 55vh" : "86vw"}
                className="object-contain"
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
      <div className="mt-6 text-center">
        <Link href={links.href} className="inline-block border-b border-foreground/40 pb-0.5 text-[13px] font-medium tracking-[0.2em] uppercase hover:border-foreground">
          {links.linkLabel}
        </Link>
      </div>
    </section>
  );
}
