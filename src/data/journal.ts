import legacyPosts from "./journal.json";
import cmsPosts from "./journal-cms.json";
import translationsEn from "./journal-i18n/en.json";
import translationsDe from "./journal-i18n/de.json";
import translationsFr from "./journal-i18n/fr.json";
import translationsEs from "./journal-i18n/es.json";
import translationsZh from "./journal-i18n/zh.json";
import translationsRu from "./journal-i18n/ru.json";
import translationsAr from "./journal-i18n/ar.json";
import { edition, type ArticleText } from "./editorial";
import type { Locale } from "@/i18n/config";

export type JournalPost = {
  slug: string;
  date: string;
  title: string;
  excerpt: string;
  categories: string[];
  cover: { src: string; width: number; height: number } | null;
  content: string;
};

type Translation = { title: string; excerpt: string; content: string };

const translations: Record<string, Record<string, Translation>> = {
  en: translationsEn,
  de: translationsDe,
  fr: translationsFr,
  es: translationsEs,
  zh: translationsZh,
  ru: translationsRu,
  ar: translationsAr,
};

/**
 * Post nella lingua richiesta: usa la traduzione se esiste, altrimenti
 * l'originale (gli articoli nuovi dal CMS restano in originale finché
 * non vengono tradotti).
 */
export function originalPost(post: JournalPost, locale: string): JournalPost {
  const t = translations[locale]?.[post.slug];
  return t ? { ...post, title: t.title, excerpt: t.excerpt, content: t.content } : post;
}

function renderText(base: JournalPost, text?: ArticleText): JournalPost {
  if (!text) return base;
  // I testi dello Studio sono testo semplice. Conserva l'HTML originale di
  // Keystatic e dei post storici finché non si sostituisce esplicitamente il corpo.
  const content = text.body === undefined ? base.content : text.body
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .split(/\n{2,}/).map((p) => `<p>${p.replaceAll("\n", "<br>")}</p>`).join("");
  return { ...base, title: text.title, excerpt: text.excerpt, content };
}

export function localizedPost(post: JournalPost, locale: string) {
  const text = edition.articles?.[post.slug]?.translations[locale as Locale];
  return renderText(originalPost(post, locale), text);
}

export function hasTranslation(slug: string, locale: string) {
  return locale === "it" || Boolean(translations[locale]?.[slug] || edition.articles?.[slug]?.translations[locale as Locale]);
}

/**
 * Articoli dal pannello /keystatic (journal-cms.json, generato al prebuild)
 * + eventuale residuo storico in journal.json. Le traduzioni vivono in
 * journal-i18n/<lingua>.json, agganciate allo slug.
 */
export const originalPosts = [
  ...(cmsPosts as JournalPost[]),
  ...(legacyPosts as JournalPost[]),
];

const published = new Map(originalPosts.map((post) => [post.slug, post]));
for (const [slug, article] of Object.entries(edition.articles ?? {})) {
  if (article.hidden) { published.delete(slug); continue; }
  const base = published.get(slug);
  published.set(slug, renderText({
    slug, date: article.date, categories: article.categories, title: base?.title ?? "",
    excerpt: base?.excerpt ?? "", content: base?.content ?? "",
    cover: article.cover === undefined ? base?.cover ?? null : article.cover,
  }, article.translations.it));
}
export const journalPosts = [...published.values()].sort((a, b) => b.date.localeCompare(a.date));

export const journalCategories = Array.from(
  new Set(journalPosts.flatMap((p) => p.categories))
).sort();

export function postBySlug(slug: string) {
  return journalPosts.find((p) => p.slug === slug);
}

export function formatDate(date: string, locale: string) {
  return new Date(date).toLocaleDateString(locale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}
