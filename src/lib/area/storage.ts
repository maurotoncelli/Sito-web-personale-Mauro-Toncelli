import path from "node:path";
import { createHmac, timingSafeEqual } from "node:crypto";
import { rm } from "node:fs/promises";
import { AwsClient } from "aws4fetch";
import { devDataDir } from "./db";

/**
 * Archivio dei file dell'area clienti. Tutto è privato: un file si raggiunge
 * solo con un indirizzo firmato che scade.
 *
 * - Online: un archivio compatibile S3 (Cloudflare R2, Supabase Storage…),
 *   con le variabili `AREA_S3_*`.
 * - In locale (`AREA_DEV_DATA_DIR`): cartella su disco, servita dalla route
 *   `/api/area/dev-blob` con la stessa logica di firma e scadenza.
 */

const HOUR = 3600;

type UrlOptions = {
  /** Secondi di validità. */
  expires: number;
  /** Se presente, il browser scarica il file con questo nome. */
  downloadName?: string;
  /**
   * Firma "a ore tonde": lo stesso file ha lo stesso indirizzo per un'ora,
   * così il browser tiene in memoria miniature e anteprime.
   */
  stable?: boolean;
};

function s3Config() {
  const endpoint = process.env.AREA_S3_ENDPOINT;
  const bucket = process.env.AREA_S3_BUCKET;
  const accessKeyId = process.env.AREA_S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AREA_S3_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return null;
  return {
    endpoint: endpoint.replace(/\/+$/, ""),
    bucket,
    client: new AwsClient({
      accessKeyId,
      secretAccessKey,
      service: "s3",
      region: process.env.AREA_S3_REGION || "auto",
    }),
  };
}

export function storageDriver(): "s3" | "fs" | null {
  if (s3Config()) return "s3";
  if (devDataDir()) return "fs";
  return null;
}

/** Solo lettere, numeri e pochi segni: niente `..`, niente barre iniziali. */
export function isSafeKey(key: string): boolean {
  return (
    key.length > 0 &&
    key.length < 600 &&
    /^[A-Za-z0-9._\-/]+$/.test(key) &&
    !key.startsWith("/") &&
    !key.split("/").some((part) => part === "" || part === "." || part === "..")
  );
}

function contentDisposition(name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

// ─── Disco locale (solo sviluppo) ─────────────────────────────────────────────

function devSecret(): string {
  return process.env.AREA_SYNC_SECRET || "area-dev-secret";
}

export function devFilePath(key: string): string {
  const dir = devDataDir();
  if (!dir || !isSafeKey(key)) throw new Error("bad-key");
  return path.join(dir, "files", key);
}

function devSignature(method: string, key: string, exp: number, dl: string): string {
  return createHmac("sha256", devSecret())
    .update(`${method}\n${key}\n${exp}\n${dl}`)
    .digest("hex")
    .slice(0, 40);
}

export function devVerify(method: string, key: string, exp: number, dl: string, sig: string): boolean {
  if (!Number.isFinite(exp) || exp * 1000 < Date.now()) return false;
  const expected = Buffer.from(devSignature(method, key, exp, dl));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function devUrl(method: "GET" | "PUT", key: string, exp: number, dl = ""): string {
  const base = process.env.AREA_PUBLIC_URL || "";
  const q = new URLSearchParams({ exp: String(exp), sig: devSignature(method, key, exp, dl) });
  if (dl) q.set("dl", dl);
  return `${base}/api/area/dev-blob/${key}?${q}`;
}

// ─── Indirizzi firmati ────────────────────────────────────────────────────────

export async function fileUrl(key: string, opts: UrlOptions): Promise<string> {
  if (!isSafeKey(key)) throw new Error("bad-key");
  const nowSec = Math.floor(Date.now() / 1000);
  const start = opts.stable ? Math.floor(nowSec / HOUR) * HOUR : nowSec;
  const s3 = s3Config();
  if (!s3) {
    return devUrl("GET", key, start + opts.expires + (opts.stable ? HOUR : 0), opts.downloadName);
  }
  const url = new URL(`${s3.endpoint}/${s3.bucket}/${key}`);
  url.searchParams.set("X-Amz-Expires", String(opts.expires + (opts.stable ? HOUR : 0)));
  if (opts.downloadName) {
    url.searchParams.set("response-content-disposition", contentDisposition(opts.downloadName));
  }
  const signed = await s3.client.sign(url.toString(), {
    method: "GET",
    aws: {
      signQuery: true,
      datetime: new Date(start * 1000).toISOString().replace(/[:-]|\.\d{3}/g, ""),
    },
  });
  return signed.url;
}

export async function uploadUrl(
  key: string,
  opts: { expires: number }
): Promise<{ url: string; method: "PUT" }> {
  if (!isSafeKey(key)) throw new Error("bad-key");
  const s3 = s3Config();
  if (!s3) {
    return { url: devUrl("PUT", key, Math.floor(Date.now() / 1000) + opts.expires), method: "PUT" };
  }
  const url = new URL(`${s3.endpoint}/${s3.bucket}/${key}`);
  url.searchParams.set("X-Amz-Expires", String(opts.expires));
  const signed = await s3.client.sign(url.toString(), { method: "PUT", aws: { signQuery: true } });
  return { url: signed.url, method: "PUT" };
}

/** Cancella tutti i file che iniziano con `prefix` (un lavoro o una consegna). */
export async function deletePrefix(prefix: string): Promise<number> {
  if (!isSafeKey(prefix.replace(/\/$/, ""))) throw new Error("bad-key");
  const s3 = s3Config();
  if (!s3) {
    await rm(devFilePath(prefix.replace(/\/$/, "")), { recursive: true, force: true });
    return 0;
  }
  let deleted = 0;
  let token: string | undefined;
  do {
    const list = new URL(`${s3.endpoint}/${s3.bucket}`);
    list.searchParams.set("list-type", "2");
    list.searchParams.set("prefix", prefix);
    if (token) list.searchParams.set("continuation-token", token);
    const res = await s3.client.fetch(list.toString());
    if (!res.ok) throw new Error(`s3-list-${res.status}`);
    const xml = await res.text();
    const keys = [...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => decodeXml(m[1]));
    for (const key of keys) {
      const del = await s3.client.fetch(`${s3.endpoint}/${s3.bucket}/${encodeKey(key)}`, {
        method: "DELETE",
      });
      if (del.ok || del.status === 404) deleted++;
    }
    token = /<IsTruncated>true<\/IsTruncated>/.test(xml)
      ? decodeXml(xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/)?.[1] ?? "")
      : undefined;
  } while (token);
  return deleted;
}

function encodeKey(key: string): string {
  return key.split("/").map(encodeURIComponent).join("/");
}

function decodeXml(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}
