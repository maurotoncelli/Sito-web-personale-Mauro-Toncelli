import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { areaEnabled, getJobByTokenHash } from "./db";
import type { AreaJobRow } from "./types";

/** Il codice del link: 20–64 caratteri tra lettere e numeri. */
export function isToken(token: string): boolean {
  return /^[A-Za-z0-9]{20,64}$/.test(token);
}

/** Online si conserva solo l'impronta del codice, mai il codice. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Le chiamate di FlowDesk portano `Authorization: Bearer <AREA_SYNC_SECRET>`. */
export function isSyncAuthorized(req: Request): boolean {
  const secret = process.env.AREA_SYNC_SECRET;
  if (!secret || secret.length < 24) return false;
  const header = req.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  return safeEqual(given, secret);
}

/**
 * Firma dell'anteprima di Mauro («Apri come cliente» in FlowDesk): con questo
 * parametro la visita non viene registrata tra gli eventi.
 */
export function previewSignature(tokenHash: string): string {
  const secret = process.env.AREA_SYNC_SECRET ?? "";
  return createHmac("sha256", secret).update(`preview:${tokenHash}`).digest("hex").slice(0, 32);
}

export function isPreview(tokenHash: string, given: string | undefined): boolean {
  if (!given || !process.env.AREA_SYNC_SECRET) return false;
  return safeEqual(given, previewSignature(tokenHash));
}

/** Il lavoro pubblicato che corrisponde a un codice, o null. */
export async function jobFromToken(token: string): Promise<AreaJobRow | null> {
  if (!areaEnabled() || !isToken(token)) return null;
  const job = await getJobByTokenHash(hashToken(token));
  if (!job || job.status !== "published") return null;
  return job;
}

/** Indirizzo IP del visitatore, per il registro di conferme e dichiarazioni. */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for") ?? "";
  return forwarded.split(",")[0].trim() || req.headers.get("x-real-ip") || "";
}
