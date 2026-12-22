import { defaultLocale, isLocale, type Locale } from "../config";
import { localize } from "@/data/editorial";
import { it, type WebMessages } from "./it";
import { en } from "./en";
import { de } from "./de";
import { fr } from "./fr";
import { es } from "./es";
import { zh } from "./zh";
import { ru } from "./ru";
import { ar } from "./ar";

const all: Record<Locale, WebMessages> = { it, en, de, fr, es, zh, ru, ar };

export function getWebMessages(locale: string, original = false): WebMessages {
  const lang = isLocale(locale) ? locale : defaultLocale;
  return original ? all[lang] : localize(all[lang], `${lang}.web`);
}

/** Mette il prezzo al posto di «{price}». */
export function withPrice(text: string, price: string): string {
  return text.replace("{price}", price);
}

export type { WebMessages };
