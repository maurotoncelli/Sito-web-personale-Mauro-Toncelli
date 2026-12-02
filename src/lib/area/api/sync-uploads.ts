import { isSyncAuthorized } from "@/lib/area/auth";
import { areaEnabled } from "@/lib/area/db";
import { deletePrefix, isSafeKey, storageDriver, uploadUrl } from "@/lib/area/storage";
import { isJobCode, jobPrefix } from "@/lib/area/validate";

/**
 * FlowDesk → sito: permessi temporanei per caricare i file di un lavoro
 * direttamente nell'archivio (POST), e pulizia di una consegna tolta (DELETE).
 * I file non passano dal sito: non ci starebbero.
 */

const UPLOAD_EXPIRES_SECONDS = 6 * 3600;
const MAX_FILES_PER_CALL = 500;

export async function POST(req: Request) {
  if (!areaEnabled() || !storageDriver()) {
    return Response.json({ error: "area-disabled" }, { status: 503 });
  }
  if (!isSyncAuthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });

  let body: { jobCode?: string; scope?: string; keys?: string[] };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad-json" }, { status: 400 });
  }
  const { jobCode, scope, keys } = body;
  const prefix =
    scope === "showcase"
      ? "showcase/"
      : jobCode && isJobCode(jobCode)
        ? jobPrefix(jobCode)
        : null;
  if (!prefix || !Array.isArray(keys) || keys.length > MAX_FILES_PER_CALL) {
    return Response.json({ error: "bad-request" }, { status: 400 });
  }
  const origin = new URL(req.url).origin;
  const uploads = [];
  for (const key of keys) {
    if (typeof key !== "string" || !key.startsWith(prefix) || !isSafeKey(key)) {
      return Response.json({ error: "bad-key", key }, { status: 400 });
    }
    const { url, method } = await uploadUrl(key, { expires: UPLOAD_EXPIRES_SECONDS });
    uploads.push({ key, method, url: url.startsWith("/") ? origin + url : url });
  }
  return Response.json({ uploads });
}

export async function DELETE(req: Request) {
  if (!areaEnabled() || !storageDriver()) {
    return Response.json({ error: "area-disabled" }, { status: 503 });
  }
  if (!isSyncAuthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });

  let body: { jobCode?: string; prefix?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad-json" }, { status: 400 });
  }
  const { jobCode, prefix } = body;
  if (!jobCode || !isJobCode(jobCode) || typeof prefix !== "string") {
    return Response.json({ error: "bad-request" }, { status: 400 });
  }
  const base = jobPrefix(jobCode);
  if (!prefix.startsWith(base) || prefix.length <= base.length || !isSafeKey(prefix.replace(/\/$/, ""))) {
    return Response.json({ error: "bad-prefix" }, { status: 400 });
  }
  const files = await deletePrefix(prefix);
  return Response.json({ ok: true, files });
}
