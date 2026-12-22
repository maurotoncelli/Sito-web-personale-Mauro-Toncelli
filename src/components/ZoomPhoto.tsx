"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import type { GalleryItem } from "@/data/gallery-items";
import type { Messages } from "@/i18n";

export function ZoomPhoto({ photo, alt, common }: {
  photo: Extract<GalleryItem, { kind: "photo" }>;
  alt: string;
  common: Pick<Messages["common"], "zoomIn" | "zoomOut">;
}) {
  const [zoom, setZoom] = useState(false);
  const position = useRef({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  // La superficie cliccabile segue la foto anche quando questa supera il viewport.
  function pan(el: HTMLButtonElement, x: number, y: number) {
    const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n));
    position.current = {
      x: clamp(x, Math.max(0, el.offsetWidth - window.innerWidth / 2)),
      y: clamp(y, Math.max(0, el.offsetHeight - window.innerHeight / 2)),
    };
    el.style.transform = `translate3d(${position.current.x}px,${position.current.y}px,0) scale(2)`;
  }

  return (
    <button
      type="button"
      aria-label={zoom ? common.zoomOut : common.zoomIn}
      aria-pressed={zoom}
      className={`relative shrink-0 select-none transition-[opacity,transform] duration-300 ease-out starting:opacity-0 ${zoom ? "touch-none cursor-zoom-out" : "cursor-zoom-in"}`}
      style={{
        width: `min(100%, 90dvh * ${photo.width / photo.height})`,
        aspectRatio: photo.width / photo.height,
      }}
      onPointerDown={(e) => {
        drag.current = null;
        if (!zoom || !e.isPrimary) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX - position.current.x, y: e.clientY - position.current.y, moved: false };
      }}
      onPointerMove={(e) => {
        const start = drag.current;
        if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const x = e.clientX - start.x, y = e.clientY - start.y;
        if (!start.moved && Math.hypot(x - position.current.x, y - position.current.y) < 5) return;
        start.moved = true;
        e.currentTarget.style.transition = "none";
        pan(e.currentTarget, x, y);
      }}
      onPointerUp={(e) => { e.currentTarget.style.transition = ""; }}
      onPointerCancel={(e) => {
        e.currentTarget.style.transition = "";
        drag.current = null;
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (e.detail && drag.current?.moved) return;
        if (zoom) e.currentTarget.style.transform = "";
        else pan(e.currentTarget, e.detail ? window.innerWidth / 2 - e.clientX : 0, e.detail ? window.innerHeight / 2 - e.clientY : 0);
        setZoom(!zoom);
      }}
    >
      <Image fill unoptimized={photo.src.startsWith("/api/studio")} src={photo.src} alt={alt} sizes={zoom ? "200vw" : "100vw"} draggable={false} className="pointer-events-none object-contain" />
    </button>
  );
}
