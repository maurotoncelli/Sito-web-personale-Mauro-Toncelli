import { weddingArt } from "@/data/wedding-area";
import { daysBetween, todayInRome, type AreaView } from "./state";

type Chapter = { title: string; lines: string[] };

// Le schede storiche hanno blocchi separati da una riga vuota in "Informazioni utili".
// Si leggono solo informazioni già destinate agli sposi, mai il piano operativo interno.
function chapters(info: string) {
  const groups: Record<"plan" | "day" | "delivery" | "package" | "payment" | "other", Chapter[]> = {
    plan: [], day: [], delivery: [], package: [], payment: [], other: [],
  };
  for (const block of info.trim().split(/\r?\n\s*\r?\n/)) {
    if (!block) continue;
    const [heading, ...body] = block.split(/\r?\n/).map((line) => line.trim());
    const title = body.length && heading === heading.toUpperCase() ? heading : "";
    const lines = (title ? body : [heading, ...body]).map((line) => line.replace(/^[-•]\s*/, ""));
    const key =
      /^(PROSSIMI PASSI|BEFORE THE WEDDING)$/.test(title) ? "plan" :
      /^(IL GIORNO DEL MATRIMONIO|HOW THE DAY WILL RUN)$/.test(title) ? "day" :
      /^(CONSEGNE|DELIVERY)$/.test(title) ? "delivery" :
      /^(PAGAMENTI|PAYMENTS)$/.test(title) ? "payment" :
      /^(WHAT['’]S INCLUDED|NOT INCLUDED)$/.test(title) ? "package" : "other";
    groups[key].push({ title, lines });
  }
  return groups;
}

export function weddingView(view: AreaView, today = todayInRome()) {
  const s = view.snapshot;
  if (s.kind !== "job" || view.webPath || !s.dates.start ||
      !/^(matrimonio|wedding|nozze)\b/i.test(s.title.trim()) ||
      view.quote.status === "open" || view.contract.status === "open") return null;

  const days = daysBetween(today, s.dates.start);
  if (!Number.isFinite(days)) return null;
  const info = chapters(s.info ?? "");
  const title = s.title.replace(/^(matrimonio|wedding|nozze)\s+/i, "").split(/\s+[—–-]\s+/)[0];
  const names = /\s(?:&|e|and)\s/i.test(title) ? title : s.client.name.split(/\s+/)[0];
  const venue = s.place.address?.split(",")[0] || s.place.city || "";
  const garden = /\b(castello|palazzo|villa|castle|tenuta)\b/i.test(venue);

  // Per i contratti già conclusi fuori dal portale, sostituire il vecchio
  // preventivo solo se le voci certe riconciliano esattamente il totale.
  const items = s.quote?.items.filter((item) => !item.isOptional && !item.optionGroup) ?? [];
  const sum = items.reduce((n, item) => n + Math.round(item.subtotal * 100), 0);
  const confirmed = !view.quote.accepted && items.length && s.total && sum === Math.round(s.total * 100)
    ? items : [];
  const difference = s.total && view.rates.length && view.rates.every((rate) => rate.payable)
    ? Math.round((s.total - view.totalDue - view.totalPaid) * 100) / 100 : 0;

  return {
    names: names || s.title, venue, days, info, confirmed, difference,
    provisional: /\b(indicativ[oa]|provisional)\b/i.test(info.day.flatMap((c) => c.lines).join(" ")),
    cover: garden ? weddingArt.garden : weddingArt.rings,
    detail: garden ? weddingArt.dress : weddingArt.garden,
  };
}

export type Wedding = NonNullable<ReturnType<typeof weddingView>>;
