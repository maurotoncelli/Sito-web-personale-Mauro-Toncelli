import type {
  AreaContractSigned,
  AreaContractSignedSummary,
  AreaDelivery,
  AreaEvent,
  AreaNote,
  AreaRate,
  AreaSnapshot,
  AreaUnlockRule,
  AreaWebPath,
} from "./types";
import { guideFromEvents, validGuide, validReviewUrl } from "./guide";
import { ratesFromRecord } from "./quote";

/**
 * Stato mostrato al cliente = copia scritta da FlowDesk + eventi online.
 *
 * Regole che non si toccano:
 * - una rata pagata con carta (evento `payment_succeeded`) è pagata anche se la
 *   copia di FlowDesk dice ancora di no;
 * - il bonifico dichiarato dal cliente NON sblocca nulla: mette solo la rata
 *   «in verifica» finché Mauro non la segna pagata;
 * - lo sblocco di una consegna si calcola qui, a ogni richiesta;
 * - un preventivo accettato dalla pagina è accettato da subito, e le sue rate
 *   si vedono (e si pagano) anche prima che FlowDesk le registri;
 * - lo stesso vale per un contratto firmato dalla pagina che porta con sé uno
 *   schema di rate: firmare è accettare.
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

/**
 * Preventivo accettabile dalla pagina.
 * - none: non c'è niente da accettare;
 * - open: il cliente può accettare adesso;
 * - expired: era accettabile ma la validità è passata;
 * - accepted: accettato (pending = FlowDesk non l'ha ancora registrato).
 */
export type QuoteView = {
  status: "none" | "open" | "expired" | "accepted";
  accepted: {
    name: string;
    at: string;
    total: number;
    items: { name: string; subtotal: number }[];
    recordHash: string;
    pending: boolean;
  } | null;
  /** Ultima domanda o richiesta di modifica mandata dal cliente. */
  questionAt: string | null;
};

export type ContractView = {
  status: "none" | "open" | "signed";
  /** Solo il riepilogo: è quello che arriva al browser. */
  signed: AreaContractSignedSummary | null;
  /** Fino a quando il PDF firmato si scarica dalla pagina (istante ISO); null = non più. */
  pdfUntil: string | null;
};

/**
 * Giorni in cui il PDF firmato si scarica dalla pagina. Per quel tempo i dati
 * completi della firma (residenza, codice fiscale, email, tratto) restano
 * online; poi non vengono più letti e vengono cancellati (vedi
 * `purgeSignedContractRecords`). Il contratto completo resta in FlowDesk.
 */
export function contractPdfDays(): number {
  const raw = process.env.AREA_CONTRACT_PDF_DAYS;
  const days = raw === undefined || raw.trim() === "" ? NaN : Number(raw);
  return Number.isFinite(days) && days >= 0 ? days : 30;
}

export type NextAction =
  | { kind: "quote" }
  | { kind: "contract" }
  | { kind: "pay"; rate: RateView; delivery: DeliveryView | null }
  | { kind: "confirm"; note: NoteView }
  | { kind: "download"; delivery: DeliveryView }
  | { kind: "none" };

export type AreaView = {
  snapshot: AreaSnapshot;
  /** Percorso siti con eventuali conferme del cliente già applicate dagli eventi. */
  webPath: AreaSnapshot["webPath"];
  rates: RateView[];
  notes: NoteView[];
  deliveries: DeliveryView[];
  quote: QuoteView;
  contract: ContractView;
  totalDue: number;
  totalPaid: number;
  next: NextAction;
};

/** Data di oggi a Roma, YYYY-MM-DD: le scadenze sono giorni, non istanti. */
export function todayInRome(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(now);
}

export function daysBetween(fromDay: string, toDay: string): number {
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

  const quote = quoteView(snapshot, events, today);
  const { pendingRates: signedRates, ...contract } = contractView(snapshot, events, now);
  // Rate nate dall'accettazione o dalla firma del contratto: finché FlowDesk
  // non le registra si usano quelle scritte nella copia accettata o firmata,
  // con il loro nome provvisorio.
  const baseRates =
    snapshot.rates.length > 0
      ? snapshot.rates
      : quote.accepted?.pending
        ? quote.pendingRates
        : signedRates;
  // Un evento scritto con il nome provvisorio («a1») vale per la rata vera.
  const alias = new Map<string, string>();
  for (const r of baseRates) if (r.ref) alias.set(r.ref, r.id);
  const rateKey = (id: string) => alias.get(id) ?? id;

  for (const e of events) {
    const d = e.data as Record<string, string | undefined>;
    if (e.type === "payment_succeeded" && d.rateId) {
      paidOnline.set(rateKey(d.rateId), e.createdAt);
      refunded.delete(rateKey(d.rateId));
    } else if (e.type === "payment_refunded" && d.rateId) {
      refunded.add(rateKey(d.rateId));
    } else if (e.type === "transfer_declared" && d.rateId) {
      declared.set(rateKey(d.rateId), e.createdAt);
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

  const rates: RateView[] = baseRates.map((r) => {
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
  const webPath = webPathFromEvents(snapshot.webPath, events);

  // Unica regola per pagina e API. Anche una firma appena raccolta è valida.
  const confirmed = snapshot.kind === "job" || snapshot.guideConfirmed === true || quote.accepted || contract.signed;
  const guide = confirmed && snapshot.guide && validGuide(snapshot.guide)
    ? guideFromEvents(snapshot.guide, events) : undefined;
  const c = snapshot.closing;
  // Consegna anche esterna. Il saldo non si deduce mai dalla mancanza di rate.
  const settled = c?.settled === true && rates.every((r) => r.state === "paid" && !refunded.has(r.id));
  const closing = snapshot.kind === "job" && c?.delivered === true ? {
    delivered: true,
    settled,
    feedbackReceived: c.feedbackReceived === true || events.some((e) => e.type === "private_feedback"),
    ...(settled && validReviewUrl(c.reviewUrl) ? { reviewUrl: c.reviewUrl } : {}),
  } : undefined;

  return {
    snapshot: { ...snapshot, guide, closing },
    webPath,
    rates,
    notes,
    deliveries,
    quote: { status: quote.status, accepted: quote.accepted, questionAt: quote.questionAt },
    contract,
    totalDue,
    totalPaid,
    next:
      quote.status === "open"
        ? { kind: "quote" }
        : contract.status === "open"
          ? { kind: "contract" }
          : nextAction(rates, notes, deliveries),
  };
}

/** Applica subito le conferme del cliente sul percorso, prima del sync di FlowDesk. */
function webPathFromEvents(path: AreaWebPath | undefined, events: AreaEvent[]): AreaWebPath | undefined {
  if (!path) return undefined;
  const next: AreaWebPath = {
    ...path,
    revisions: {
      ...path.revisions,
      rounds: (path.revisions.rounds ?? []).map((r) => ({ ...r })),
    },
    banners: { ...path.banners },
    extras: path.extras.map((e) => ({ ...e })),
    steps: path.steps.map((s) => ({ ...s })),
  };
  for (const e of events) {
    const d = e.data as Record<string, string | number | undefined>;
    const at = typeof d.at === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.at)
      ? d.at
      : e.createdAt.slice(0, 10);
    const who = typeof d.name === "string" ? d.name : "";
    if (e.type === "web_request_submitted") {
      next.lastRequestAt = e.createdAt;
      const kind = e.data?.requestKind;
      if (kind === "included" || kind === "extra" || kind === "issue" || kind === "general") {
        next.lastRequestKind = kind;
      } else {
        next.lastRequestKind = "general";
      }
    } else if (e.type === "web_layout_approved" && !next.revisions.layoutApprovedAt) {
      next.revisions.layoutApprovedAt = at;
      next.steps = next.steps.map((s) => (s.id === "layout" ? { ...s, status: "done", at } : s));
      if (next.current === "layout") next.current = "texts";
    } else if (e.type === "web_texts_approved" && !next.revisions.textsApprovedAt) {
      next.revisions.textsApprovedAt = at;
      next.banners.textsLocked = true;
      next.steps = next.steps.map((s) => (s.id === "texts" ? { ...s, status: "done", at } : s));
      if (next.current === "texts") next.current = "features";
    } else if (e.type === "web_extra_responded" && d.extraId) {
      next.extras = next.extras.map((ex) =>
        ex.id === d.extraId && ex.status === "proposed"
          ? { ...ex, status: d.status === "rejected" ? "rejected" : "accepted", at }
          : ex,
      );
    } else if (e.type === "web_revision_confirmed" && d.roundId) {
      next.revisions.rounds = (next.revisions.rounds ?? []).map((r) =>
        r.id === d.roundId && r.status === "proposed"
          ? { ...r, status: "confirmed", confirmedAt: at, confirmedBy: who || r.confirmedBy }
          : r,
      );
    }
  }
  return next;
}

/** L'evento della firma: quello che FlowDesk ha registrato, o l'ultimo di questa versione. */
function signedEvent(snapshot: AreaSnapshot, events: AreaEvent[]): AreaEvent | null {
  const c = snapshot.contract;
  if (!c) return null;
  const match = c.signed
    ? (e: AreaEvent) => e.data.recordHash === c.signed!.recordHash
    : (e: AreaEvent) => e.data.version === c.version;
  return [...events].reverse().find((e) => e.type === "contract_signed" && match(e)) ?? null;
}

/** Istante fino al quale i dati completi della firma si possono ancora leggere. */
function recordUntil(event: AreaEvent): Date {
  return new Date(Date.parse(event.createdAt) + contractPdfDays() * 86400000);
}

/**
 * Dati completi della firma, per generare il PDF: solo entro i giorni
 * previsti e solo se l'evento li contiene ancora. Non vanno mai al browser.
 */
export function signedContractRecord(
  snapshot: AreaSnapshot,
  events: AreaEvent[],
  now = new Date()
): { signed: AreaContractSigned; recordJson: string; bodyHash: string } | null {
  const event = signedEvent(snapshot, events);
  if (!event || typeof event.data.recordJson !== "string") return null;
  if (now.getTime() >= recordUntil(event).getTime()) return null;
  const recordJson = event.data.recordJson;
  let record: Partial<AreaContractSigned> & { bodyHash?: string };
  try {
    record = JSON.parse(recordJson);
  } catch {
    return null;
  }
  if (!record || typeof record !== "object" || !Array.isArray(record.signers)) return null;
  return {
    recordJson,
    bodyHash: typeof record.bodyHash === "string" ? record.bodyHash : "",
    signed: {
      at: String(record.at ?? event.createdAt),
      version: String(record.version ?? event.data.version ?? ""),
      recordHash: String(event.data.recordHash ?? ""),
      choiceId: record.choiceId,
      choiceLabel: record.choiceLabel,
      choicePrice: record.choicePrice,
      signers: record.signers,
      portfolio: record.portfolio ?? { channels: [], conditions: {} },
      specificClausesApproved: Boolean(record.specificClausesApproved),
      declarationAccepted: Boolean(record.declarationAccepted),
      rates: Array.isArray(record.rates) ? record.rates : undefined,
      total: typeof record.total === "number" ? record.total : undefined,
      ip: typeof record.ip === "string" ? record.ip : undefined,
      eventId: event.id,
    },
  };
}

/** Le rate scritte nella copia firmata di un contratto, così come sono. */
function recordRates(event: AreaEvent): unknown {
  try {
    return JSON.parse(String(event.data.recordJson ?? "{}")).rates;
  } catch {
    return undefined;
  }
}

function contractView(
  snapshot: AreaSnapshot,
  events: AreaEvent[],
  now: Date
): ContractView & { pendingRates: AreaRate[] } {
  const c = snapshot.contract;
  if (!c) return { status: "none", signed: null, pdfUntil: null, pendingRates: [] };
  const full = signedContractRecord(snapshot, events, now);
  const event = signedEvent(snapshot, events);
  const pdfUntil = full && event ? recordUntil(event).toISOString() : null;

  if (c.signed) {
    return { status: "signed", signed: { ...c.signed, pending: false }, pdfUntil, pendingRates: [] };
  }
  // Firmato sulla pagina e non ancora letto da FlowDesk: vale da subito.
  if (event) {
    const names = Array.isArray(event.data.names) ? event.data.names.map(String) : [];
    return {
      status: "signed",
      signed: {
        at: full?.signed.at ?? event.createdAt,
        version: String(event.data.version ?? c.version),
        recordHash: String(event.data.recordHash ?? ""),
        choiceLabel: typeof event.data.choiceLabel === "string" ? event.data.choiceLabel : undefined,
        choicePrice: typeof event.data.choicePrice === "number" ? event.data.choicePrice : undefined,
        signers: names.map((fullName, i) => ({
          role: c.signerRoles[i] || "",
          fullName,
        })),
        portfolio: { channels: full?.signed.portfolio.channels ?? [] },
        pending: true,
      },
      pdfUntil,
      // Le rate nate con la firma si vedono (e si pagano) da subito. Si leggono
      // dalla copia firmata anche quando il PDF non si scarica più da qui.
      pendingRates: ratesFromRecord(snapshot.jobCode, recordRates(event)),
    };
  }
  return { status: c.open ? "open" : "none", signed: null, pdfUntil: null, pendingRates: [] };
}

function quoteView(
  snapshot: AreaSnapshot,
  events: AreaEvent[],
  today: string
): QuoteView & { pendingRates: AreaRate[] } {
  const accept = snapshot.quote?.accept;
  let questionAt: string | null = null;
  for (const e of events) if (e.type === "quote_change_requested") questionAt = e.createdAt;
  const none = { status: "none" as const, accepted: null, questionAt, pendingRates: [] };
  if (!accept) return none;

  if (accept.accepted) {
    const a = accept.accepted;
    return {
      status: "accepted",
      accepted: { name: a.name, at: a.at, total: a.total, items: a.items, recordHash: a.recordHash, pending: false },
      questionAt,
      pendingRates: [],
    };
  }
  if (!accept.open) return none;

  // Accettazione fatta sulla pagina e non ancora letta da FlowDesk: vale se
  // riguarda proprio questa versione del preventivo.
  const event = [...events]
    .reverse()
    .find((e) => e.type === "quote_accepted" && e.data.version === accept.version);
  if (event) {
    let record: { items?: { name?: string; subtotal?: number }[]; rates?: unknown } = {};
    try {
      record = JSON.parse(String(event.data.recordJson ?? "{}"));
    } catch {}
    return {
      status: "accepted",
      accepted: {
        name: String(event.data.name ?? ""),
        at: event.createdAt,
        total: Number(event.data.total) || 0,
        items: (record.items ?? []).map((it) => ({ name: String(it.name ?? ""), subtotal: Number(it.subtotal) || 0 })),
        recordHash: String(event.data.recordHash ?? ""),
        pending: true,
      },
      questionAt,
      pendingRates: ratesFromRecord(snapshot.jobCode, record.rates),
    };
  }

  const validUntil = snapshot.quote?.validUntil;
  return {
    status: validUntil && validUntil < today ? "expired" : "open",
    accepted: null,
    questionAt,
    pendingRates: [],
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
