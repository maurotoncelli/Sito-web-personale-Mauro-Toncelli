import type {
  AreaContractPlanStep,
  AreaPlanStep,
  AreaPlannedRate,
  AreaQuoteAccept,
  AreaQuoteItem,
  AreaRate,
} from "./types";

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

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** «a1», «a2»… in `ref`: il nome della rata finché FlowDesk non la registra. */
export type PlannedRate = AreaPlannedRate;

/**
 * Le rate che nascono firmando un contratto, per la proposta scelta (`""` se
 * il contratto non ha proposte). Una rata senza importo per quella proposta
 * non nasce. `day` è il giorno della firma (a Roma).
 */
export function contractRates(
  plan: AreaContractPlanStep[] | undefined,
  choiceId: string,
  day: string,
): PlannedRate[] {
  return (plan ?? [])
    .map((step) => ({ step, cents: Math.round((Number(step.amounts?.[choiceId]) || 0) * 100) }))
    .filter(({ cents }) => cents > 0)
    .map(({ step, cents }, i) => ({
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
    }));
}

/**
 * Le rate che nascono dalle voci scelte e da uno schema.
 *
 * Una rata può valere per una sola voce (`item`): succede quando una parte del
 * lavoro ha i suoi tempi di pagamento, per esempio una seconda fase
 * facoltativa. Le altre rate si dividono tutto il resto. Dentro ogni gruppo i
 * centesimi di arrotondamento finiscono sull'ultima rata, così la somma è
 * sempre il totale. Le rate di una voce non scelta non nascono.
 * `indexes` sono le voci scelte, `day` il giorno dell'accettazione (a Roma).
 */
export function planRates(
  plan: AreaPlanStep[],
  items: AreaQuoteItem[],
  indexes: number[],
  day: string,
): PlannedRate[] {
  const cents = (index: number) => Math.round((items[index]?.subtotal || 0) * 100);
  const scopeOf = (step: AreaPlanStep) => (typeof step.item === "number" ? step.item : -1);
  const withOwnRates = new Set(plan.map(scopeOf).filter((scope) => scope >= 0));
  const baseOf = (scope: number) =>
    scope >= 0
      ? indexes.includes(scope) ? cents(scope) : 0
      : indexes.filter((i) => !withOwnRates.has(i)).reduce((sum, i) => sum + cents(i), 0);
  const lastOf = new Map<number, number>();
  plan.forEach((step, i) => lastOf.set(scopeOf(step), i));
  const used = new Map<number, number>();

  return plan
    .map((step, i) => {
      const scope = scopeOf(step);
      const base = baseOf(scope);
      const before = used.get(scope) ?? 0;
      const part = lastOf.get(scope) === i ? base - before : Math.round((base * step.percent) / 100);
      used.set(scope, before + part);
      return { step, part };
    })
    .filter(({ part }) => part > 0)
    .map(({ step, part }, i) => ({
      ref: `a${i + 1}`,
      label: step.label,
      amount: part / 100,
      due: step.due,
      days: step.due === "acceptance" ? (step.days ?? 0) : undefined,
      dueDate:
        step.due === "acceptance"
          ? addDays(day, step.days ?? 0)
          : step.due === "date" && step.date
            ? step.date
            : null,
    }));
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
