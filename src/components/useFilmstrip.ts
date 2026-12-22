"use client";

import { useLayoutEffect, useRef } from "react";

// Stessa curva di HeroSlider per i comandi; al rilascio del dito si rallenta
// subito, senza una seconda accelerazione.
const slide = "transform 700ms cubic-bezier(0.65,0,0.35,1)";
const settle = "transform 420ms cubic-bezier(0.22,1,0.36,1)";

export function useFilmstrip(active: number, select: (index: number) => void, count: number, overview: boolean) {
  const rail = useRef<HTMLDivElement>(null);
  const centers = useRef<number[]>([]);
  const index = useRef(active);
  const wasOverview = useRef(overview);

  useLayoutEffect(() => {
    const track = rail.current!;
    const viewport = track.parentElement!;
    let drag: { id: number; start: number; origin: number; moved: boolean } | null = null;
    let wheelTimer: number | undefined;
    let position = 0;

    function measure() {
      const mid = viewport.clientWidth / 2;
      centers.current = Array.from(track.children, (el) => {
        const item = el as HTMLElement;
        return mid - item.offsetLeft - item.offsetWidth / 2;
      });
      track.style.transition = "none";
      track.style.transform = `translate3d(${centers.current[index.current]}px,0,0)`;
    }

    function move(x: number) {
      const first = centers.current[0], last = centers.current[count - 1];
      position = Math.max(Math.min(first, last), Math.min(Math.max(first, last), x));
      track.style.transition = "none";
      track.style.transform = `translate3d(${position}px,0,0)`;
    }

    function finish(dx = 0) {
      const offsets = centers.current;
      let target = offsets.reduce((best, x, i) =>
        Math.abs(x - position) < Math.abs(offsets[best] - position) ? i : best, 0);
      if (target === index.current && Math.abs(dx) > 45) {
        const next = target + Math.sign(dx * (offsets[count - 1] - offsets[0]));
        if (offsets[next] !== undefined) target = next;
      }
      track.style.transition = settle;
      track.style.transform = `translate3d(${offsets[target]}px,0,0)`;
      index.current = target;
      select(target);
    }

    // Leggiamo la posizione reale una volta sola, anche a metà transizione.
    function currentX() {
      return track.getBoundingClientRect().left - viewport.getBoundingClientRect().left;
    }
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0) return;
      window.clearTimeout(wheelTimer);
      wheelTimer = undefined;
      drag = { id: e.pointerId, start: e.clientX, origin: 0, moved: false };
    }
    function pointerMove(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.start;
      if (!drag.moved) {
        if (Math.abs(dx) < 6) return;
        track.setPointerCapture(e.pointerId);
        drag.origin = currentX();
        drag.moved = true;
        track.dataset.dragging = "";
      }
      move(drag.origin + dx);
    }
    function up(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return;
      if (drag.moved) finish(e.type === "pointerup" ? e.clientX - drag.start : 0);
      delete track.dataset.dragging;
      drag = null;
    }
    function wheel(e: WheelEvent) {
      if (drag || e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (!wheelTimer) position = currentX();
      move(position - e.deltaX * (e.deltaMode === 1 ? 16 : 1));
      window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => {
        wheelTimer = undefined;
        finish();
      }, 110);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    for (const child of track.children) observer.observe(child);
    track.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", pointerMove);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    track.addEventListener("wheel", wheel, { passive: false });
    return () => {
      window.clearTimeout(wheelTimer);
      observer.disconnect();
      track.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", pointerMove);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      track.removeEventListener("wheel", wheel);
    };
  }, [count, select]);

  useLayoutEffect(() => {
    const fromGrid = wasOverview.current && !overview;
    wasOverview.current = overview;
    if (index.current === active && !fromGrid) return;
    const jump = fromGrid || Math.abs(active - index.current) > 1;
    index.current = active;
    const track = rail.current!;
    track.style.transition = jump ? "none" : slide;
    track.style.transform = `translate3d(${centers.current[active]}px,0,0)`;
    const target = track.children[active];
    if (target instanceof HTMLElement && track.contains(document.activeElement)) {
      target.focus({ preventScroll: true });
    }
    if (jump && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      track.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 340, easing: "ease-out" });
    }
  }, [active, overview]);

  return rail;
}
