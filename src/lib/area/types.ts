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
  /**
   * Nome («a1», «a2»…) che la rata aveva sulla pagina quando è nata da un
   * preventivo accettato online, prima che FlowDesk la registrasse. Gli eventi
   * scritti con quel nome valgono per questa rata.
   */
  ref?: string;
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

/** Una rata dello schema di pagamento proposto con il preventivo. */
export type AreaPlanStep = {
  label: string;
  /** Parte del totale, in percento. La somma delle rate fa 100. */
  percent: number;
  /** Quando si paga: all'accettazione (entro `days` giorni), alla consegna, a una data. */
  /** «start»: quando parte quella parte del lavoro, senza data. */
  due: "acceptance" | "delivery" | "date" | "start";
  /** Se c'è: la rata vale solo per questa voce del preventivo (posizione in `items`). */
  item?: number;
  days?: number;
  date?: string;
};

/**
 * Una rata già calcolata, com'è scritta nella copia accettata o firmata:
 * importo, scadenza e il nome provvisorio («a1», «a2»…) con cui la pagina la
 * mostra finché FlowDesk non la registra.
 */
export type AreaPlannedRate = {
  ref: string;
  label: string;
  amount: number;
  due: AreaPlanStep["due"];
  days?: number;
  dueDate: string | null;
};

/** Testo legale che il cliente legge prima di accettare. Sempre in italiano. */
export type AreaLegalDocument = {
  id: "terms" | "withdrawal" | "privacy";
  text: string;
  version: number;
};

/**
 * Preventivo che il cliente può accettare dalla pagina. C'è solo se Mauro lo
 * ha acceso sul lavoro in FlowDesk, oppure se è già stato accettato.
 */
export type AreaQuoteAccept = {
  /** true = adesso si può accettare. */
  open: boolean;
  /** Impronta di tutto ciò che si accetta: voci, rate, testi. */
  version: string;
  clientType: "consumer" | "business";
  plan: AreaPlanStep[];
  /** Nota accanto al totale, es. sull'IVA. */
  priceNote?: string;
  /** true = si chiede anche il consenso, facoltativo, all'uso delle immagini nel portfolio. */
  askPortfolio?: boolean;
  documents: AreaLegalDocument[];
  /** Elenco delle clausole che un'azienda approva in modo specifico. */
  businessClauses?: string;
  /** Accettazione già registrata in FlowDesk. */
  accepted?: {
    name: string;
    at: string;
    total: number;
    items: { name: string; subtotal: number }[];
    recordHash: string;
    eventId?: string;
  } | null;
};

/** Una proposta selezionabile dentro il contratto (es. con video / senza video). */
export type AreaContractChoice = {
  id: string;
  label: string;
  description?: string;
  price?: number;
};

/**
 * Una rata che nasce quando il contratto viene firmato. L'importo è scritto
 * per ciascuna proposta, perché le rate di un contratto sono cifre concordate
 * e non percentuali.
 */
export type AreaContractPlanStep = {
  label: string;
  /** Quando si paga: alla firma (entro `days` giorni), a una data, alla consegna. */
  due: "acceptance" | "date" | "delivery";
  days?: number;
  date?: string;
  /** Importo per proposta (chiave = id della proposta; "" = contratto senza proposte). */
  amounts: Record<string, number>;
};

/** Un pulsante/opzione di pubblicazione immagini o condizione facoltativa. */
export type AreaContractOption = {
  id: string;
  label: string;
  /** 'toggle' = pulsante sì/no; 'text' = spunta + campo testo facoltativo. */
  kind: "toggle" | "text";
  placeholder?: string;
};

export type AreaContractSignerRecord = {
  role: string;
  fullName: string;
  email: string;
  address: string;
  taxCode: string;
  otpVerified: boolean;
  /** Tratto di firma disegnato a schermo (data URL PNG). */
  signaturePng?: string;
};

export type AreaContractSigned = {
  at: string;
  version: string;
  recordHash: string;
  choiceId?: string;
  choiceLabel?: string;
  choicePrice?: number;
  signers: AreaContractSignerRecord[];
  portfolio: {
    channels: string[];
    conditions: Record<string, string | boolean>;
  };
  specificClausesApproved: boolean;
  declarationAccepted: boolean;
  /** Rate nate con la firma (se il contratto ha uno schema di rate) e loro totale. */
  rates?: AreaPlannedRate[];
  total?: number;
  ip?: string;
  eventId?: string;
  pending?: boolean;
};

/**
 * Quello che la pagina mostra di un contratto firmato, e quello che FlowDesk
 * rimanda online dopo averlo registrato: chi ha firmato, quando, che cosa ha
 * scelto e l'impronta. Niente email, residenza, codice fiscale o tratto della
 * firma: quelli servono solo a generare il PDF, per un tempo limitato.
 */
export type AreaContractSignedSummary = {
  at: string;
  version: string;
  recordHash: string;
  choiceLabel?: string;
  choicePrice?: number;
  signers: { role: string; fullName: string }[];
  portfolio: { channels: string[] };
  pending?: boolean;
};

/**
 * Contratto compilabile e firmabile online direttamente nella pagina del cliente.
 * Se presente e `open: true`, il cliente può leggere gli articoli, scegliere le
 * opzioni (proposte e pubblicazione social), inserire i dati di 1 o 2 firmatari,
 * verificare l'email con un codice OTP e firmare; prima e dopo può scaricare il PDF.
 */
export type AreaContract = {
  open: boolean;
  version: string;
  title: string;
  subtitle?: string;
  /** Righe del fornitore/fotografo (es. nome, sede, P.IVA, contatti). */
  providerLines: string[];
  signersCount: 1 | 2;
  signerRoles: string[];
  signerHints?: { firstName?: string; email?: string }[];
  choiceTitle?: string;
  choices?: AreaContractChoice[];
  /** Testo completo degli articoli in Markdown semplice. */
  bodyMarkdown: string;
  /** Elenco clausole da approvare specificamente (artt. 1341 e 1342 c.c.). */
  specificClauses?: string;
  portfolio?: {
    enabled: boolean;
    intro?: string;
    channels: AreaContractOption[];
    conditions: AreaContractOption[];
  };
  /**
   * Rate che nascono alla firma. Se c'è, firmare vuol dire anche accettare il
   * preventivo: FlowDesk lo trasforma in lavoro e registra queste rate.
   */
  plan?: AreaContractPlanStep[];
  /** true = dopo la firma mostra subito il rimando alla sezione Pagamenti (#pagamenti). */
  linkToPayment?: boolean;
  paymentNote?: string;
  /** Firma già registrata in FlowDesk (o null se ancora da firmare): solo il riepilogo. */
  signed?: AreaContractSignedSummary | null;
};

export type WebRequestKind = "included" | "extra" | "issue" | "general";

/** Percorso progetto siti web (lista bianca da FlowDesk). */
export type AreaWebPath = {
  current: string;
  currentIndex: number;
  /** Ricevuta calcolata dagli eventi, distinta dall’approvazione di una revisione. */
  lastRequestAt?: string;
  lastRequestKind?: WebRequestKind;
  steps: { id: string; status: string; at?: string }[];
  materials: { id: string; label: string; status: string; due?: string; at?: string }[];
  features: { id: string; label: string; status: string; owner: string; at?: string }[];
  revisions: {
    included: number;
    used: number;
    extraFrom: number;
    layoutApprovedAt?: string;
    layoutUrl?: string;
    textsApprovedAt?: string;
    /** Round di revisione con riepilogo modifiche (da confermare in Area Clienti). */
    rounds?: {
      id: string;
      n: number;
      summary: string;
      status: string;
      proposedAt?: string;
      confirmedAt?: string;
      confirmedBy?: string;
    }[];
  };
  payments: {
    signaturePct: number;
    layoutPct: number;
    deliveryPct: number;
    layoutAltDays: number;
    deliveryMaxDays: number;
    clientDelayDoesNotMovePayment: boolean;
  };
  extras: { id: string; kind?: "revision"; title: string; amount: number; status: string; at?: string }[];
  banners: { materialsDelay: boolean; textsLocked: boolean };
};

export type AreaGuide = {
  key: string;
  lang: string;
  title: string;
  intro: string;
  sections: { title: string; text: string }[];
  faq: { question: string; answer: string }[];
  checklist: { id: string; label: string }[];
  checked: string[];
};

/** Del feedback, FlowDesk può rimandare sul sito soltanto la ricevuta. */
export type AreaClosing = {
  delivered: boolean;
  settled: boolean;
  reviewUrl?: string;
  feedbackReceived: boolean;
};

export const ratingKeys = ["quality", "communication", "organization", "timing", "overall"] as const;
export type FeedbackRatings = Partial<Record<(typeof ratingKeys)[number], number>>;
export const feedbackTextLimit = 2000;

export type AreaSnapshot = {
  v: 1;
  jobCode: string;
  /** Conferma registrata a mano in FlowDesk: vale solo per la guida, mai per firme o rate. */
  guideConfirmed?: boolean;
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
  /** Percorso siti web (checklist, revisioni, extra). Assente sui lavori foto/video. */
  webPath?: AreaWebPath;
  guide?: AreaGuide;
  closing?: AreaClosing;
  currency: string;
  total?: number | null;
  quote?: {
    items: AreaQuoteItem[];
    terms?: string;
    priceNote?: string;
    validUntil?: string | null;
    min: number;
    max: number;
    accept?: AreaQuoteAccept;
  } | null;
  contract?: AreaContract | null;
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
  | "guide_checked"
  | "private_feedback"
  | "transfer_declared"
  | "note_acknowledged"
  | "note_comment"
  | "file_downloaded"
  | "checkout_started"
  | "payment_succeeded"
  | "payment_refunded"
  | "quote_accepted"
  | "quote_confirmation_sent"
  | "quote_change_requested"
  | "contract_signed"
  | "contract_confirmation_sent"
  | "web_layout_approved"
  | "web_texts_approved"
  | "web_extra_responded"
  | "web_request_submitted"
  | "web_revision_confirmed";

export type AreaEvent = {
  id: string;
  jobCode: string;
  type: AreaEventType;
  data: Record<string, unknown>;
  createdAt: string;
};

/** Eventi che cambiano lo stato: FlowDesk deve averli letti prima di riscrivere il lavoro. */
export const STATE_EVENT_TYPES: AreaEventType[] = [
  "guide_checked",
  "private_feedback",
  "transfer_declared",
  "note_acknowledged",
  "note_comment",
  "payment_succeeded",
  "payment_refunded",
  "quote_accepted",
  "contract_signed",
  "web_layout_approved",
  "web_texts_approved",
  "web_extra_responded",
  "web_request_submitted",
  "web_revision_confirmed",
];
