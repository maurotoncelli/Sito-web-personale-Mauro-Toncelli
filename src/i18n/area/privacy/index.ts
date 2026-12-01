import { defaultLocale, isLocale, type Locale } from "../../config";
import { it, type PrivacyDoc } from "./it";
import { en } from "./en";
import { de } from "./de";
import { fr } from "./fr";
import { es } from "./es";
import { zh } from "./zh";
import { ru } from "./ru";
import { ar } from "./ar";

const all: Record<Locale, PrivacyDoc> = { it, en, de, fr, es, zh, ru, ar };

/** Informativa sulla privacy dell'area personale, nella lingua della pagina. */
export function getAreaPrivacy(locale: string): PrivacyDoc {
  return all[isLocale(locale) ? locale : defaultLocale];
}

export type { PrivacyDoc };
