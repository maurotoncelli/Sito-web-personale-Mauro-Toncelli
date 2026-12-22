import { isLocale } from "./config";
import type { SiteMode } from "@/data/editorial";

export const availabilityText = {
  it: { holiday: "Sono in vacanza. Risponderò ai messaggi al rientro.", maintenance: "Sito in manutenzione. Ti aspetto di nuovo a breve.", back: "Rientro previsto" },
  en: { holiday: "I’m away and will reply when I return.", maintenance: "Under maintenance. Please come back soon.", back: "Back on" },
  de: { holiday: "Ich bin im Urlaub und antworte nach meiner Rückkehr.", maintenance: "Wartungsarbeiten. Bitte schau bald wieder vorbei.", back: "Zurück am" },
  fr: { holiday: "Je suis en vacances et répondrai à mon retour.", maintenance: "Site en maintenance. À très bientôt.", back: "Retour prévu le" },
  es: { holiday: "Estoy de vacaciones. Responderé a mi regreso.", maintenance: "Sitio en mantenimiento. Vuelve pronto.", back: "Regreso previsto" },
  ru: { holiday: "Я в отпуске и отвечу после возвращения.", maintenance: "Сайт на техническом обслуживании. Заходите позже.", back: "Дата возвращения" },
  zh: { holiday: "我正在休假，回来后会回复消息。", maintenance: "网站维护中，请稍后再来。", back: "预计返回日期" },
  ar: { holiday: "أنا في إجازة وسأرد على الرسائل عند عودتي.", maintenance: "الموقع قيد الصيانة. يُرجى العودة قريبًا.", back: "تاريخ العودة المتوقع" },
};

export function availabilityNotice(status: SiteMode, lang: string) {
  const locale = isLocale(lang) ? lang : "it";
  const t = availabilityText[locale];
  const date = status.until && new Date(`${status.until}T12:00:00Z`).toLocaleDateString(locale, { dateStyle: "long", timeZone: "UTC" });
  return [status.messages[locale] || t[status.mode], date && `${t.back}: ${date}`].filter(Boolean).join(" · ");
}
