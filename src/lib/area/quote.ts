import type { AreaPlanStep, AreaQuoteAccept, AreaQuoteItem, AreaRate } from "./types";

/**
 * Preventivo accettabile dalla pagina: come si scelgono le voci, quanto fa il
 * totale e quali rate ne escono. Questo file gira uguale nel browser (per far
 * vedere totale e rate mentre il cliente sceglie) e sul server (che rifà i
 * conti da capo: del browser non ci si fida).
 *
 * Le voci di un preventivo sono di tre tipi:
 * - fisse: fanno sempre parte del lavoro;
 * - facoltative (`isOptional` senza gruppo): si aggiungono con una spunta,
 *   mai già spuntate;
 * - alternative (`optionGroup`): se ne sceglie una per gruppo; se nel gruppo
 *   c'è una voce facoltativa si può anche non sceglierne nessuna.
 */

export type QuoteSelection = {
  /** Indici delle voci facoltative aggiunte. */
  addons: number[];
  /** Per ogni gruppo di alternative: indice della voce scelta, o null = nessuna. */
  groups: Record<string, number | null | undefined>;
};

export type QuoteGroup = { name: string; options: number[]; optional: boolean };

export type QuoteStructure = { fixed: number[]; addons: number[]; groups: QuoteGroup[] };

export function quoteStructure(items: AreaQuoteItem[]): QuoteStructure {
  const fixed: number[] = [];
  const addons: number[] = [];
  const groups: QuoteGroup[] = [];
  items.forEach((item, index) => {
    if (item.optionGroup) {
      let group = groups.find((g) => g.name === item.optionGroup);
      if (!group) {
        group = { name: item.optionGroup, options: [], optional: false };
        groups.push(group);
      }
      group.options.push(index);
      if (item.isOptional) group.optional = true;
    } else if (item.isOptional) {
      addons.push(index);
    } else {
      fixed.push(index);
    }
  });
  return { fixed, addons, groups };
}

export type ResolvedSelection =
  | { ok: true; indexes: number[]; total: number }
  | { ok: false; missingGroup: string };

/** Voci che il cliente prende davvero e totale, in centesimi esatti. */
export function resolveSelection(items: AreaQuoteItem[], selection: QuoteSelection): ResolvedSelection {
  const structure = quoteStructure(items);
  const chosen = new Set<number>(structure.fixed);
  for (const index of structure.addons) {
    if (selection.addons.includes(index)) chosen.add(index);
  }
  for (const group of structure.groups) {
    const pick = selection.groups[group.name];
    if (typeof pick === "number" && group.options.includes(pick)) {
      chosen.add(pick);
    } else if (!(group.optional && pick === null)) {
      return { ok: false, missingGroup: group.name };
    }
  }
  const indexes = [...chosen].sort((a, b) => a - b);
  const cents = indexes.reduce((sum, i) => sum + Math.round((items[i].subtotal || 0) * 100), 0);
  return { ok: true, indexes, total: cents / 100 };
}

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export type PlannedRate = {
  /** «a1», «a2»…: il nome della rata finché FlowDesk non la registra. */
  ref: string;
  label: string;
  amount: number;
  due: AreaPlanStep["due"];
  days?: number;
  dueDate: string | null;
};

/**
 * Le rate che nascono da un totale e da uno schema. I centesimi di
 * arrotondamento finiscono sull'ultima rata, così la somma è sempre il totale.
 * `day` è il giorno dell'accettazione (a Roma).
 */
export function planRates(plan: AreaPlanStep[], total: number, day: string): PlannedRate[] {
  const totalCents = Math.round(total * 100);
  let used = 0;
  return plan.map((step, i) => {
    const last = i === plan.length - 1;
    const cents = last ? totalCents - used : Math.round((totalCents * step.percent) / 100);
    used += cents;
    return {
      ref: `a${i + 1}`,
      label: step.label,
      amount: cents / 100,
      due: step.due,
      days: step.due === "acceptance" ? (step.days ?? 0) : undefined,
      dueDate:
        step.due === "acceptance"
          ? addDays(day, step.days ?? 0)
          : step.due === "date" && step.date
            ? step.date
            : null,
    };
  });
}

/** Le spunte che servono per poter accettare, secondo il tipo di cliente. */
export function requiredChecks(accept: AreaQuoteAccept): ("terms" | "privacy" | "withdrawal" | "clauses")[] {
  const required: ("terms" | "privacy" | "withdrawal" | "clauses")[] = ["terms"];
  if (accept.documents.some((d) => d.id === "privacy")) required.push("privacy");
  if (accept.clientType === "consumer" && accept.documents.some((d) => d.id === "withdrawal")) {
    required.push("withdrawal");
  }
  if (accept.clientType === "business" && accept.businessClauses) required.push("clauses");
  return required;
}

/** Rate mostrate subito dopo l'accettazione, prima che FlowDesk le registri. */
export function ratesFromRecord(jobCode: string, rates: unknown): AreaRate[] {
  if (!Array.isArray(rates)) return [];
  return rates
    .filter((r): r is PlannedRate => Boolean(r) && typeof r === "object" && typeof (r as PlannedRate).ref === "string")
    .map((r, i) => ({
      id: r.ref,
      ref: r.ref,
      label: String(r.label ?? ""),
      amount: Number(r.amount) || 0,
      dueDate: typeof r.dueDate === "string" ? r.dueDate : null,
      status: "unpaid" as const,
      reference: `${jobCode}-R${i + 1}`,
      payable: (Number(r.amount) || 0) > 0,
    }));
}
