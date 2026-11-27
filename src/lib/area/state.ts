import type {
  AreaDelivery,
  AreaEvent,
  AreaNote,
  AreaRate,
  AreaSnapshot,
  AreaUnlockRule,
} from "./types";

/**
 * Stato mostrato al cliente = copia scritta da FlowDesk + eventi online.
 *
 * Regole che non si toccano:
 * - una rata pagata con carta (evento `payment_succeeded`) è pagata anche se la
 *   copia di FlowDesk dice ancora di no;
 * - il bonifico dichiarato dal cliente NON sblocca nulla: mette solo la rata
 *   «in verifica» finché Mauro non la segna pagata;
 * - lo sblocco di una consegna si calcola qui, a ogni richiesta.
 */

const REVIEW_DAYS = 10;
const DUE_SOON_DAYS = 7;

export type RateState = "paid" | "review" | "overdue" | "due" | "planned";

export type RateView = AreaRate & {
  state: RateState;
  /** Giorni di ritardo (solo se scaduta). */
  daysLate: number;
  paidOn: string | null;
  transferDeclaredAt: string | null;
};

export type NoteView = Omit<AreaNote, "ack" | "comments"> & {
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
  comments: { text: string; name: string; at: string }[];
};

export type DeliveryView = AreaDelivery & {
  unlocked: boolean;
  expired: boolean;
  /** La rata che la sblocca, quando è una sola. */
  lockRate: RateView | null;
  downloads: number;
};

export type NextAction =
  | { kind: "pay"; rate: RateView; delivery: DeliveryView | null }
  | { kind: "confirm"; note: NoteView }
  | { kind: "download"; delivery: DeliveryView }
  | { kind: "none" };

export type AreaView = {
  snapshot: AreaSnapshot;
  rates: RateView[];
  notes: NoteView[];
  deliveries: DeliveryView[];
  totalDue: number;
  totalPaid: number;
  next: NextAction;
};

/** Data di oggi a Roma, YYYY-MM-DD: le scadenze sono giorni, non istanti. */
export function todayInRome(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(now);
}

function daysBetween(fromDay: string, toDay: string): number {
  const a = Date.parse(`${fromDay}T00:00:00Z`);
  const b = Date.parse(`${toDay}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

function ruleSatisfied(rule: AreaUnlockRule, rates: RateView[]): boolean {
  switch (rule.kind) {
    case "free":
      return true;
    case "rate":
      return rates.find((r) => r.id === rule.rateId)?.state === "paid";
    case "all":
      return rates.every((r) => r.state === "paid");
    case "manual":
      return false;
  }
}

export function buildView(snapshot: AreaSnapshot, events: AreaEvent[], now = new Date()): AreaView {
  const today = todayInRome(now);

  const paidOnline = new Map<string, string>();
  const refunded = new Set<string>();
  const declared = new Map<string, string>();
  const acks = new Map<string, { at: string; name: string; hash: string }>();
  const comments = new Map<string, { text: string; name: string; at: string }[]>();
  // Osservazioni che il gestionale ha già registrato e rimanda nello snapshot:
  // dagli eventi si prendono solo quelle più nuove.
  const knownComments = new Set<string>();
  for (const n of snapshot.notes) {
    for (const c of n.comments ?? []) knownComments.add(c.eventId);
  }
  const downloads = new Map<string, number>();

  for (const e of events) {
    const d = e.data as Record<string, string | undefined>;
    if (e.type === "payment_succeeded" && d.rateId) {
      paidOnline.set(d.rateId, e.createdAt);
      refunded.delete(d.rateId);
    } else if (e.type === "payment_refunded" && d.rateId) {
      refunded.add(d.rateId);
    } else if (e.type === "transfer_declared" && d.rateId) {
      declared.set(d.rateId, e.createdAt);
    } else if (e.type === "note_acknowledged" && d.noteId) {
      acks.set(d.noteId, { at: e.createdAt, name: d.name ?? "", hash: d.hash ?? "" });
    } else if (e.type === "note_comment" && d.noteId && d.text && !knownComments.has(e.id)) {
      const list = comments.get(d.noteId) ?? [];
      list.push({ text: d.text, name: d.name ?? "", at: e.createdAt });
      comments.set(d.noteId, list);
    } else if (e.type === "file_downloaded" && d.deliveryId) {
      downloads.set(d.deliveryId, (downloads.get(d.deliveryId) ?? 0) + 1);
    }
  }

  // Consegne pubblicate legate a una rata: se la rata non è pagata, è da pagare ora.
  const awaited = new Set<string>();
  for (const d of snapshot.deliveries) {
    if (d.rule.kind === "rate" && !d.forcedUnlock) awaited.add(d.rule.rateId);
  }
  const hasAllRuleDelivery = snapshot.deliveries.some((d) => d.rule.kind === "all" && !d.forcedUnlock);

  const rates: RateView[] = snapshot.rates.map((r) => {
    const onlineAt = paidOnline.get(r.id);
    const isPaid = r.status === "paid" || (Boolean(onlineAt) && !refunded.has(r.id));
    const declaredAt = declared.get(r.id) ?? null;
    let state: RateState = "planned";
    let daysLate = 0;
    if (isPaid) {
      state = "paid";
    } else if (
      declaredAt &&
      daysBetween(declaredAt.slice(0, 10), today) <= REVIEW_DAYS
    ) {
      state = "review";
    } else if (r.dueDate && r.dueDate < today) {
      state = "overdue";
      daysLate = daysBetween(r.dueDate, today);
    } else if (
      (r.dueDate && daysBetween(today, r.dueDate) <= DUE_SOON_DAYS) ||
      awaited.has(r.id) ||
      hasAllRuleDelivery
    ) {
      state = "due";
    }
    return {
      ...r,
      state,
      daysLate,
      paidOn: isPaid ? (r.paidAt ?? onlineAt?.slice(0, 10) ?? null) : null,
      transferDeclaredAt: declaredAt,
    };
  });

  const notes: NoteView[] = snapshot.notes.map((n) => {
    const ack = acks.get(n.id);
    // La conferma vale solo per il testo che il cliente aveva davanti.
    const valid = ack && ack.hash === n.hash;
    const { ack: storedAck, comments: storedComments, ...note } = n;
    const stored = (storedComments ?? []).map((c) => ({ text: c.text, name: c.name, at: c.at }));
    return {
      ...note,
      acknowledgedAt: valid ? ack.at : (storedAck?.at ?? null),
      acknowledgedBy: valid ? ack.name : (storedAck?.name ?? null),
      comments: [...stored, ...(comments.get(n.id) ?? [])],
    };
  });

  const deliveries: DeliveryView[] = snapshot.deliveries.map((d) => {
    const unlocked = Boolean(d.forcedUnlock) || ruleSatisfied(d.rule, rates);
    const lockRate =
      d.rule.kind === "rate"
        ? (rates.find((r) => r.id === (d.rule as { rateId: string }).rateId) ?? null)
        : d.rule.kind === "all"
          ? (rates.find((r) => r.state !== "paid") ?? null)
          : null;
    return {
      ...d,
      unlocked,
      expired: Boolean(d.expiresAt && d.expiresAt < today),
      lockRate: unlocked ? null : lockRate,
      downloads: downloads.get(d.id) ?? 0,
    };
  });

  const totalPaid = rates.filter((r) => r.state === "paid").reduce((s, r) => s + r.amount, 0);
  const totalDue = rates.filter((r) => r.state !== "paid").reduce((s, r) => s + r.amount, 0);

  return {
    snapshot,
    rates,
    notes,
    deliveries,
    totalDue,
    totalPaid,
    next: nextAction(rates, notes, deliveries),
  };
}

function nextAction(rates: RateView[], notes: NoteView[], deliveries: DeliveryView[]): NextAction {
  // 1. File pronti ma bloccati: è la leva più forte.
  const locked = deliveries.find((d) => !d.unlocked && !d.expired && d.lockRate?.payable);
  if (locked?.lockRate && locked.lockRate.state !== "review") {
    return { kind: "pay", rate: locked.lockRate, delivery: locked };
  }
  // 2. Rata scaduta, poi rata in scadenza.
  const payable = rates.filter((r) => r.payable);
  const late = payable.find((r) => r.state === "overdue") ?? payable.find((r) => r.state === "due");
  if (late) return { kind: "pay", rate: late, delivery: null };
  // 3. Brief o decisioni da confermare.
  const toConfirm = notes.find((n) => n.needsAck && !n.acknowledgedAt);
  if (toConfirm) return { kind: "confirm", note: toConfirm };
  // 4. File sbloccati e mai scaricati.
  const ready = deliveries.find(
    (d) => d.unlocked && !d.expired && d.downloads === 0 && d.type !== "link" && d.items.length > 0
  );
  if (ready) return { kind: "download", delivery: ready };
  return { kind: "none" };
}
