import { defaultLocale, isLocale, type Locale } from "../config";
import { it, type AreaMessages } from "./it";
import { en } from "./en";
import { de } from "./de";
import { fr } from "./fr";
import { es } from "./es";
import { zh } from "./zh";
import { ru } from "./ru";
import { ar } from "./ar";

const all: Record<Locale, AreaMessages> = { it, en, de, fr, es, zh, ru, ar };

export function getAreaMessages(locale: string): AreaMessages {
  return all[isLocale(locale) ? locale : defaultLocale];
}

export type { AreaMessages };
