"use client";

import Image from "next/image";
import { useState } from "react";
import { weddingArt } from "@/data/wedding-area";
import { weddingCopy } from "@/i18n/area/wedding";
import type { Locale } from "@/i18n";
import { buttonPrimary, inputClass } from "./api";

export function WeddingMoodboard({ locale, subject, email, imageLabel }: {
  locale: Locale; subject: string; email: string; imageLabel: string;
}) {
  const w = weddingCopy[locale];
  const [selected, setSelected] = useState<string[]>([]);
  const [schedule, setSchedule] = useState("");
  const [preferences, setPreferences] = useState("");

  function draft() {
    // Solo riferimenti del portfolio pubblico. Non includere l'URL dell'area privata.
    const body = [
      selected.length && `${w.selected}:\n${selected.map((src) => src.split("/").pop()).join("\n")}`,
      schedule.trim() && `${w.schedule}:\n${schedule.trim()}`,
      preferences.trim() && `${w.preferences}:\n${preferences.trim()}`,
    ].filter(Boolean).join("\n\n");
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(`${w.ideas} · ${subject}`)}&body=${encodeURIComponent(body)}`;
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
      <div>
        <p className="mb-5 max-w-xl text-lg">{w.hint}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {weddingArt.inspiration.map((src, i) => {
            const chosen = selected.includes(src);
            return (
              <button
                key={src}
                type="button"
                aria-pressed={chosen}
                aria-label={`${imageLabel} ${i + 1}`}
                onClick={() => setSelected((prev) => prev.includes(src) ? prev.filter((s) => s !== src) : [...prev, src])}
                className="group relative aspect-[4/5] cursor-pointer overflow-hidden bg-surface focus-visible:outline-offset-2"
              >
                <Image src={src} alt="" fill sizes="(min-width: 1024px) 210px, (min-width: 640px) 32vw, 46vw"
                  className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-105" />
                <span aria-hidden className={`absolute end-2 bottom-2 grid size-7 place-items-center rounded-full border border-white text-lg leading-none ${
                  chosen ? "bg-white text-black" : "bg-black/35 text-white"
                }`}>{chosen ? "✓" : "+"}</span>
              </button>
            );
          })}
        </div>
        <p aria-live="polite" className="mt-3 text-sm text-muted">{w.selected}: {selected.length}</p>
      </div>
      <div className="space-y-5">
        <label className="block">
          <span className="mb-2 block font-medium">{w.schedule}</span>
          <textarea rows={4} maxLength={600} className={`w-full ${inputClass}`} value={schedule} onChange={(e) => setSchedule(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-2 block font-medium">{w.preferences}</span>
          <textarea rows={4} maxLength={600} className={`w-full ${inputClass}`} value={preferences} onChange={(e) => setPreferences(e.target.value)} />
        </label>
        <button type="button" onClick={draft} disabled={!selected.length && !schedule.trim() && !preferences.trim()}
          className={`${buttonPrimary} disabled:cursor-not-allowed disabled:opacity-45`}>
          {w.share} <span aria-hidden className="ms-2">↗</span>
        </button>
        <p className="max-w-md text-sm text-muted">{w.draft}</p>
      </div>
    </div>
  );
}
