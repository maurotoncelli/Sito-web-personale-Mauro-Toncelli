import overrides from "./editorial.json";
import type { MediaItem } from "./portfolio";
import type { VideoItem } from "./videos";
import type { Locale } from "@/i18n/config";

export type Style = { background?: string; foreground?: string; weight?: number; scale?: number; spacing?: number };
export type ArticleText = { title: string; excerpt: string; body?: string };
export type Article = {
  date: string; categories: string[]; cover?: MediaItem | null; hidden?: boolean;
  translations: Partial<Record<Locale, ArticleText>>;
};
export type SiteMode = {
  mode: "holiday" | "maintenance"; until: string; messages: Partial<Record<Locale, string>>;
};
export type Edition = {
  copy: Record<string, string>;
  images: Record<string, string>;
  albums: Record<string, MediaItem[]>;
  style: Style;
  media?: Record<string, { alt: Partial<Record<Locale, string>>; tags: string[] }>;
  movies?: VideoItem[];
  articles?: Record<string, Article>;
  availability?: SiteMode;
};
export const edition = overrides as Edition;

export function photoAlt(src: string, locale: string, fallback: string) {
  return edition.media?.[src]?.alt[locale as Locale] || fallback;
}

// Solo valori di testo esistenti. L'editor non aggiunge proprietà ai dizionari
// e non modifica i dati generati da Keystatic.
export function localize<T extends object>(source: T, prefix: string): T {
  const entries = Object.entries(edition.copy).filter(([key]) => key.startsWith(`${prefix}.`));
  if (!entries.length) return source;
  const result = structuredClone(source);
  for (const [key, value] of entries) {
    const parts = key.slice(prefix.length + 1).split(".");
    const last = parts.pop()!;
    let node: unknown = result;
    for (const part of parts) {
      if (!node || typeof node !== "object" || !Object.hasOwn(node, part)) { node = null; break; }
      node = Reflect.get(node, part);
    }
    if (node && typeof node === "object" && Object.hasOwn(node, last) && typeof Reflect.get(node, last) === "string") {
      Reflect.set(node, last, value);
    }
  }
  return result;
}

export function appearance(style: Style) {
  return [
    style.background && `html:not([data-theme=dark]){--background:${style.background}}`,
    style.foreground && `html:not([data-theme=dark]){--foreground:${style.foreground}}`,
    style.weight && `body :is(h1,h2,h3,h4,h5,h6){font-weight:${style.weight}}`,
    style.scale && `html{font-size:${style.scale}%}`,
    style.spacing !== undefined && `body :is(h1,h2,h3,h4,h5,h6){letter-spacing:${style.spacing / 100}em}`,
  ].filter(Boolean).join("\n");
}
