/** Formati per la pagina del cliente, nella lingua della pagina. */

/** Sostituisce le parti tra graffe: fill("Scadenza {date}", { date: "3 marzo" }). */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in values ? String(values[key]) : whole
  );
}

export function money(amount: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      maximumFractionDigits: 2,
      // In italiano e spagnolo le migliaia a quattro cifre uscirebbero senza
      // punto («2750 €»): in un contratto e in un preventivo si scrive «2.750 €».
      useGrouping: "always",
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

/** Importo come va scritto in un bonifico: 1234.50 */
export function plainAmount(amount: number): string {
  return amount.toFixed(2);
}

/** "2026-11-27" o una data ISO completa → "27 novembre 2026". */
export function longDate(value: string | null | undefined, locale: string): string {
  if (!value) return "";
  const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dayOnly ? `${value}T12:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: dayOnly ? "UTC" : "Europe/Rome",
  }).format(date);
}

/** Data e ora (ora italiana): "27 nov 2026, 14:05". */
export function dateTime(value: string | null | undefined, locale: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Rome",
  }).format(date);
}

export function fileSize(bytes: number, locale: string): string {
  const units = ["kB", "MB", "GB"];
  let value = bytes / 1000;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit++;
  }
  const digits = value >= 100 || unit === 0 ? 0 : 1;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value)} ${units[unit]}`;
}
