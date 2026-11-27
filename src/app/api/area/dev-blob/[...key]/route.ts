import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { devDataDir } from "@/lib/area/db";
import { devFilePath, devVerify, isSafeKey } from "@/lib/area/storage";

/**
 * Archivio su disco, SOLO per le prove in locale: fa quello che online fa
 * l'archivio S3 con gli indirizzi firmati. In produzione risponde sempre 404
 * (`devDataDir()` è spento).
 */

type Ctx = { params: Promise<{ key: string[] }> };

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".pdf": "application/pdf",
  ".zip": "application/zip",
};

function check(req: Request, method: "GET" | "PUT", key: string): boolean {
  if (!devDataDir() || !isSafeKey(key)) return false;
  const q = new URL(req.url).searchParams;
  return devVerify(method, key, Number(q.get("exp")), q.get("dl") ?? "", q.get("sig") ?? "");
}

export async function GET(req: Request, ctx: Ctx) {
  const key = (await ctx.params).key.join("/");
  if (!check(req, "GET", key)) return new Response("Not found", { status: 404 });

  const file = devFilePath(key);
  const info = await stat(file).catch(() => null);
  if (!info?.isFile()) return new Response("Not found", { status: 404 });

  const headers = new Headers({
    "Content-Type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  });
  const dl = new URL(req.url).searchParams.get("dl");
  if (dl) {
    headers.set(
      "Content-Disposition",
      `attachment; filename="${dl.replace(/[^\x20-\x7e]|["\\]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(dl)}`
    );
  }

  // I video chiedono il file a pezzi.
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1;
    if (start > end || start >= info.size) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
    }
    headers.set("Content-Range", `bytes ${start}-${end}/${info.size}`);
    headers.set("Content-Length", String(end - start + 1));
    const stream = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(stream, { status: 206, headers });
  }

  headers.set("Content-Length", String(info.size));
  return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, { headers });
}

export async function PUT(req: Request, ctx: Ctx) {
  const key = (await ctx.params).key.join("/");
  if (!check(req, "PUT", key)) return new Response("Not found", { status: 404 });
  if (!req.body) return new Response("Empty body", { status: 400 });

  const file = devFilePath(key);
  await mkdir(path.dirname(file), { recursive: true });
  await pipeline(Readable.fromWeb(req.body as never), createWriteStream(file));
  return new Response(null, { status: 200 });
}
