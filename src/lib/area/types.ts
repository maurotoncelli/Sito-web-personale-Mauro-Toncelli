/**
 * Area clienti — forma dei dati.
 *
 * La copia di un lavoro (`AreaSnapshot`) la scrive solo FlowDesk, il gestionale
 * in locale. Il sito non la modifica mai: ci aggiunge sopra gli eventi
 * (`AreaEvent`), cioè quello che fa il cliente. Lo stato mostrato in pagina è
 * sempre "copia + eventi" (vedi state.ts).
 *
 * Piano completo: PIANO-AREA-CLIENTI.md nella cartella del progetto.
 */

export type AreaRate = {
  id: string;
  label: string;
  amount: number;
  /** YYYY-MM-DD, oppure null se non c'è una scadenza. */
  dueDate: string | null;
  status: "unpaid" | "paid";
  paidAt?: string | null;
  method?: string | null;
  /** Causale unica della rata, es. MT26-0096-R2. */
  reference: string;
  /** false = importo ancora da definire: si vede ma non si paga. */
  payable: boolean;
};

export type AreaFileRef = {
  /** Percorso nell'archivio. Non esce mai verso il browser. */
  key: string;
  size: number;
};

export type AreaItem = {
  id: string;
  name: string;
  kind: "image" | "video" | "file";
  width?: number;
  height?: number;
  variants: {
    /** Miniatura per la griglia. */
    thumb?: AreaFileRef;
    /** Miniatura con filigrana: quella della griglia finché la consegna è bloccata. */
    lthumb?: AreaFileRef;
    /** Anteprima con filigrana: l'unica visibile prima dello sblocco. */
    preview?: AreaFileRef;
    /** Versione compressa per il web, senza filigrana. */
    web?: AreaFileRef;
    /** File originale. */
    full?: AreaFileRef;
  };
};

export type AreaZip = {
  variant: "web" | "full";
  part: number;
  parts: number;
  name: string;
  key: string;
  size: number;
};

export type AreaUnlockRule =
  | { kind: "free" }
  | { kind: "rate"; rateId: string }
  | { kind: "all" }
  | { kind: "manual" };

export type AreaDelivery = {
  id: string;
  title: string;
  type: "gallery" | "video" | "files" | "link";
  note?: string;
  rule: AreaUnlockRule;
  /** «Sblocca comunque» premuto da Mauro in FlowDesk. */
  forcedUnlock?: boolean;
  publishedAt: string;
  /** YYYY-MM-DD: dopo questa data i file non si scaricano più. */
  expiresAt?: string | null;
  items: AreaItem[];
  zips: AreaZip[];
  link?: { url: string; label?: string };
};

export type AreaDocument = {
  id: string;
  title: string;
  type: "contract" | "invoice" | "quote" | "receipt" | "other";
  date?: string | null;
  name: string;
  key: string;
  size: number;
};

export type AreaNote = {
  id: string;
  kind: "brief" | "decision" | "note";
  title?: string;
  text: string;
  /** Data e ora in cui Mauro l'ha scritta (ISO). */
  createdAt: string;
  /** true = al cliente viene chiesta la conferma. */
  needsAck: boolean;
  /** Impronta del testo: la conferma del cliente si riferisce a questa. */
  hash: string;
  /**
   * Conferma e osservazioni che il gestionale ha già registrato. Così la
   * storia resta anche se la pagina viene tolta dal sito e poi ripubblicata.
   */
  ack?: { name: string; at: string } | null;
  comments?: { eventId: string; name: string; text: string; at: string }[];
};

export type AreaUpdate = { id: string; date: string; time?: string; note: string };

export type AreaQuoteItem = {
  name: string;
  description?: string;
  quantity?: number;
  unit?: string;
  rate?: number;
  subtotal: number;
  optionGroup?: string;
  isOptional?: boolean;
};

export type AreaSnapshot = {
  v: 1;
  jobCode: string;
  title: string;
  kind: "quote" | "job";
  client: { name: string };
  dates: {
    start?: string | null;
    startTime?: string | null;
    endTime?: string | null;
    delivery?: string | null;
  };
  place: { address?: string; city?: string };
  /** Fasi del lavoro e indice di quella attuale. */
  phase?: { steps: string[]; current: number } | null;
  currency: string;
  total?: number | null;
  quote?: {
    items: AreaQuoteItem[];
    terms?: string;
    validUntil?: string | null;
    min: number;
    max: number;
  } | null;
  rates: AreaRate[];
  bank?: { beneficiary: string; iban: string; bic?: string; bankName?: string } | null;
  deliveries: AreaDelivery[];
  documents: AreaDocument[];
  updates: AreaUpdate[];
  notes: AreaNote[];
  info?: string;
  contact: { name: string; phone?: string; whatsapp?: string; email?: string };
};

export type AreaJobRow = {
  jobCode: string;
  tokenHash: string;
  status: "published" | "suspended";
  lang: string;
  snapshot: AreaSnapshot;
  revision: number;
  updatedAt: string;
};

export type AreaEventType =
  | "page_viewed"
  | "transfer_declared"
  | "note_acknowledged"
  | "note_comment"
  | "file_downloaded"
  | "checkout_started"
  | "payment_succeeded"
  | "payment_refunded";

export type AreaEvent = {
  id: string;
  jobCode: string;
  type: AreaEventType;
  data: Record<string, unknown>;
  createdAt: string;
};

/** Eventi che cambiano lo stato: FlowDesk deve averli letti prima di riscrivere il lavoro. */
export const STATE_EVENT_TYPES: AreaEventType[] = [
  "transfer_declared",
  "note_acknowledged",
  "note_comment",
  "payment_succeeded",
  "payment_refunded",
];
