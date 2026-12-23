import { isLocale } from "@/i18n/config";
import type { AreaClosing, AreaEvent, AreaGuide } from "./types";

const googleHosts = new Set([
  "g.page", "google.com", "www.google.com", "search.google.com",
  "maps.app.goo.gl", "maps.google.com", "goo.gl",
]);

export function validReviewUrl(value: unknown): value is string {
  if (typeof value !== "string" || !/^https:\/\//i.test(value) || /[\s\\]/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && googleHosts.has(url.host);
  } catch {
    return false;
  }
}

function only(value: unknown, fields: string[]): boolean {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).every((key) => fields.includes(key));
}

function text(value: unknown, max: number): boolean {
  return typeof value === "string" && value.length <= max && !!value.trim();
}

export function validGuide(g: AreaGuide): boolean {
  if (!only(g, ["key", "lang", "title", "intro", "sections", "faq", "checklist", "checked"])
    || !text(g.key, 32) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(g.key) || !isLocale(g.lang)
    || !text(g.title, 160) || !text(g.intro, 1500)
    || !Array.isArray(g.sections) || g.sections.length > 12
    || !g.sections.every((s) => only(s, ["title", "text"]) && text(s.title, 160) && text(s.text, 3000))
    || !Array.isArray(g.faq) || g.faq.length > 16
    || !g.faq.every((f) => only(f, ["question", "answer"]) && text(f.question, 240) && text(f.answer, 2000))
    || !Array.isArray(g.checklist) || g.checklist.length > 20
    || !Array.isArray(g.checked) || g.checked.length > g.checklist.length) return false;

  const ids = new Set<string>();
  for (const item of g.checklist) {
    if (!only(item, ["id", "label"]) || typeof item.id !== "string" || !/^[a-f0-9]{24}$/i.test(item.id)
      || ids.has(item.id) || !text(item.label, 240)) return false;
    ids.add(item.id);
  }
  return g.checked.every((id) => ids.delete(id)); // né doppioni né punti di una vecchia versione
}

export function validClosing(c: AreaClosing): boolean {
  return only(c, ["delivered", "settled", "reviewUrl", "feedbackReceived"])
    && typeof c.delivered === "boolean" && typeof c.settled === "boolean"
    && typeof c.feedbackReceived === "boolean"
    && (c.reviewUrl === undefined || validReviewUrl(c.reviewUrl));
}

/** Gli id sono versionati per punto: una modifica non azzera gli altri. */
export function guideFromEvents(guide: AreaGuide, events: AreaEvent[]): AreaGuide {
  const checked = new Set(guide.checked);
  for (const e of events) {
    if (e.type !== "guide_checked") continue;
    const { id, checked: done } = e.data;
    if (typeof id !== "string" || typeof done !== "boolean") continue;
    if (done) checked.add(id);
    else checked.delete(id);
  }
  return { ...guide, checked: guide.checklist.map((item) => item.id).filter((id) => checked.has(id)) };
}
