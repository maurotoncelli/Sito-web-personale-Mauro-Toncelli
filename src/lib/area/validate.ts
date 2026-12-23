import { validClosing, validGuide } from "./guide";
import { isSafeKey } from "./storage";
import type { AreaSnapshot } from "./types";

export function isJobCode(code: string): boolean {
  return /^[A-Z]{2,4}\d{2}-\d{4,6}$/.test(code);
}

/** Cartella dell'archivio riservata a un lavoro. */
export function jobPrefix(jobCode: string): string {
  return `jobs/${jobCode}/`;
}

/**
 * Controllo di forma sulla copia mandata da FlowDesk. Non è una difesa da
 * FlowDesk (che è fidato), ma da errori: una copia rotta non deve arrivare
 * davanti al cliente, e nessun file può puntare fuori dalla cartella del lavoro.
 */
export function validateSnapshot(jobCode: string, s: unknown): string | null {
  if (!s || typeof s !== "object") return "snapshot mancante";
  const snap = s as Partial<AreaSnapshot>;
  if (snap.v !== 1) return "versione non riconosciuta";
  if (snap.jobCode !== jobCode) return "codice lavoro diverso dall'indirizzo";
  if (typeof snap.title !== "string" || !snap.title.trim()) return "titolo mancante";
  if (snap.kind !== "quote" && snap.kind !== "job") return "tipo non valido";
  if (typeof snap.currency !== "string" || !/^[A-Z]{3}$/.test(snap.currency)) return "valuta non valida";
  if (!snap.client || typeof snap.client.name !== "string") return "cliente mancante";
  if (!snap.contact || typeof snap.contact.name !== "string") return "contatti mancanti";
  if (snap.guide !== undefined && !validGuide(snap.guide)) return "guida non valida";
  if (snap.guideConfirmed !== undefined && typeof snap.guideConfirmed !== "boolean") return "stato guida non valido";
  if (snap.closing !== undefined && !validClosing(snap.closing)) return "chiusura non valida";
  if (Object.keys(snap).some((key) => /feedback|^ratings$/i.test(key))) {
    return "il feedback privato non fa parte della copia del lavoro";
  }
  for (const list of ["rates", "deliveries", "documents", "updates", "notes"] as const) {
    if (!Array.isArray(snap[list])) return `elenco ${list} mancante`;
  }

  const ids = new Set<string>();
  for (const r of snap.rates!) {
    if (!r.id || ids.has(`r:${r.id}`)) return "rata senza id o doppia";
    ids.add(`r:${r.id}`);
    if (typeof r.amount !== "number" || !Number.isFinite(r.amount) || r.amount < 0) {
      return `importo non valido sulla rata ${r.id}`;
    }
    if (r.status !== "paid" && r.status !== "unpaid") return `stato non valido sulla rata ${r.id}`;
    if (r.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(r.dueDate)) return `scadenza non valida sulla rata ${r.id}`;
  }

  const prefix = jobPrefix(jobCode);
  const badKey = (key: unknown) =>
    typeof key !== "string" || !key.startsWith(prefix) || !isSafeKey(key);

  for (const d of snap.deliveries!) {
    if (!d.id || !d.title || !d.rule) return "consegna incompleta";
    if (d.rule.kind === "rate" && !ids.has(`r:${d.rule.rateId}`)) {
      return `la consegna «${d.title}» punta a una rata che non c'è`;
    }
    if (!Array.isArray(d.items) || !Array.isArray(d.zips)) return "consegna senza elenco file";
    for (const item of d.items) {
      for (const ref of Object.values(item.variants ?? {})) {
        if (ref && badKey(ref.key)) return `file fuori dalla cartella del lavoro: ${item.name}`;
      }
    }
    for (const zip of d.zips) {
      if (badKey(zip.key)) return `archivio fuori dalla cartella del lavoro: ${zip.name}`;
    }
  }
  for (const doc of snap.documents!) {
    if (badKey(doc.key)) return `documento fuori dalla cartella del lavoro: ${doc.name}`;
  }
  // Preventivo accettabile: senza versione, rate o testi non si può accettare nulla.
  const accept = snap.quote?.accept;
  if (accept) {
    if (typeof accept.version !== "string" || !accept.version) return "preventivo senza versione";
    if (accept.clientType !== "consumer" && accept.clientType !== "business") return "tipo di cliente non valido";
    if (!Array.isArray(accept.plan) || !Array.isArray(accept.documents)) return "preventivo senza rate o testi";
    if (accept.open) {
      // Le rate legate a una voce fanno 100% per quella voce, le altre tra loro.
      const sums = new Map<number, number>();
      for (const step of accept.plan) {
        const scope = typeof step?.item === "number" ? step.item : -1;
        if (scope >= (snap.quote?.items.length ?? 0)) return "una rata è legata a una voce che non c'è";
        sums.set(scope, (sums.get(scope) ?? 0) + (Number(step?.percent) || 0));
      }
      if (sums.size === 0 || [...sums.values()].some((sum) => Math.abs(sum - 100) > 0.001)) {
        return "le rate del preventivo non fanno 100%";
      }
      if (!accept.documents.some((d) => d.id === "terms" && d.text)) return "mancano le condizioni generali";
    }
    for (const doc of accept.documents) {
      if (!["terms", "withdrawal", "privacy"].includes(doc.id) || typeof doc.text !== "string") {
        return "testo legale non riconosciuto";
      }
    }
  }
  if (snap.contract) {
    const c = snap.contract;
    if (typeof c.version !== "string" || !c.version) return "contratto senza versione";
    if (typeof c.title !== "string" || !c.title.trim()) return "contratto senza titolo";
    if (typeof c.bodyMarkdown !== "string" || !c.bodyMarkdown.trim()) return "contratto senza testo";
    if (c.signersCount !== 1 && c.signersCount !== 2) return "numero di firmatari non valido";
    if (!Array.isArray(c.signerRoles) || c.signerRoles.length < c.signersCount) return "ruoli firmatari mancanti";
    if (c.plan !== undefined) {
      // Rate che nascono alla firma: per ogni proposta devono fare il suo prezzo.
      if (!Array.isArray(c.plan)) return "rate del contratto non valide";
      const choices = Array.isArray(c.choices) ? c.choices : [];
      const keys = choices.length > 0 ? choices.map((ch) => ch.id) : [""];
      const cents = new Map<string, number>(keys.map((k) => [k, 0]));
      for (const step of c.plan) {
        if (!step || typeof step.label !== "string" || !step.label.trim()) return "rata del contratto senza nome";
        if (!["acceptance", "date", "delivery"].includes(step.due)) return "rata del contratto: scadenza non riconosciuta";
        if (step.due === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(String(step.date ?? ""))) {
          return "rata del contratto senza data";
        }
        if (!step.amounts || typeof step.amounts !== "object") return "rata del contratto senza importi";
        for (const [key, amount] of Object.entries(step.amounts)) {
          if (!cents.has(key)) return "rata del contratto legata a una proposta che non c'è";
          if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) {
            return "rata del contratto con un importo non valido";
          }
          cents.set(key, cents.get(key)! + Math.round(amount * 100));
        }
      }
      if (c.open && c.plan.length > 0) {
        for (const key of keys) {
          const price = choices.find((ch) => ch.id === key)?.price;
          const sum = cents.get(key) ?? 0;
          if (sum <= 0) return "una proposta del contratto non ha rate";
          if (typeof price === "number" && sum !== Math.round(price * 100)) {
            return "le rate del contratto non fanno il prezzo della proposta";
          }
        }
      }
    }
    if (c.signed) {
      // Online torna solo il riepilogo della firma. Una copia con residenza,
      // codice fiscale, email o tratto della firma si rifiuta per intero.
      const sig = c.signed as Record<string, unknown>;
      if (typeof sig.recordHash !== "string" || !/^[0-9a-f]{64}$/.test(sig.recordHash)) {
        return "firma del contratto senza impronta";
      }
      const allowed = ["at", "version", "recordHash", "choiceLabel", "choicePrice", "signers", "portfolio"];
      if (Object.keys(sig).some((k) => !allowed.includes(k))) return "firma del contratto con dati in più";
      if (!Array.isArray(sig.signers)) return "firma del contratto senza firmatari";
      for (const signer of sig.signers as Record<string, unknown>[]) {
        if (!signer || Object.keys(signer).some((k) => k !== "role" && k !== "fullName")) {
          return "firma del contratto con dati personali in più";
        }
      }
      const portfolio = sig.portfolio as Record<string, unknown> | undefined;
      if (!portfolio || Object.keys(portfolio).some((k) => k !== "channels") || !Array.isArray(portfolio.channels)) {
        return "firma del contratto: pubblicazione non valida";
      }
    }
  }
  for (const n of snap.notes!) {
    if (!n.id || typeof n.text !== "string" || !n.hash) return "annotazione incompleta";
  }
  return null;
}
