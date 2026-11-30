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
  for (const n of snap.notes!) {
    if (!n.id || typeof n.text !== "string" || !n.hash) return "annotazione incompleta";
  }
  return null;
}
