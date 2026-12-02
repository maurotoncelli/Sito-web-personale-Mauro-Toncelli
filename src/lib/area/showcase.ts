import { createHash, timingSafeEqual } from "node:crypto";
import { storageDriver } from "./storage";

/**
 * Accesso alla vetrina privata matrimoni (`/[locale]/privato/[token]`).
 *
 * Il codice segreto sta nella variabile d'ambiente `PRIVATE_SHOWCASE_TOKEN`
 * (almeno 16 caratteri). Se manca, o se l'archivio non è configurato, la
 * vetrina resta spenta e risponde 404.
 */

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

export function showcaseEnabled(): boolean {
  const token = process.env.PRIVATE_SHOWCASE_TOKEN;
  return Boolean(token && token.trim().length >= 16 && storageDriver() !== null);
}

export function isShowcaseToken(token: string): boolean {
  const secret = (process.env.PRIVATE_SHOWCASE_TOKEN ?? "").trim();
  if (secret.length < 16 || !storageDriver()) return false;
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(token)) return false;
  return timingSafeEqual(digest(token), digest(secret));
}
