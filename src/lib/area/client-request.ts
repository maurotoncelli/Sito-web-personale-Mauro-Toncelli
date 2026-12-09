import { hashToken, isPreview, jobFromToken } from "./auth";
import { areaEnabled, eventsForJob } from "./db";
import { buildView, type AreaView } from "./state";
import type { AreaJobRow } from "./types";

/**
 * Parte comune delle azioni del cliente (bonifico, conferma, download, carta):
 * dal codice del link al lavoro e al suo stato calcolato sul momento.
 * Una risposta di errore non dice mai se il codice esiste o no.
 */

export type ClientContext = {
  job: AreaJobRow;
  view: AreaView;
  /** true = è Mauro che guarda «come cliente»: niente eventi, niente avvisi. */
  preview: boolean;
  body: Record<string, unknown>;
};

const MAX_BODY_CHARS = 20_000;

export async function clientContext(
  req: Request,
  token: string,
  maxBodyChars: number = MAX_BODY_CHARS
): Promise<ClientContext | Response> {
  if (!areaEnabled()) return Response.json({ error: "not-found" }, { status: 404 });
  const job = await jobFromToken(token);
  if (!job) return Response.json({ error: "not-found" }, { status: 404 });

  let body: Record<string, unknown> = {};
  try {
    const raw = await req.text();
    if (raw.length > maxBodyChars) return Response.json({ error: "too-large" }, { status: 413 });
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      body = parsed as Record<string, unknown>;
    }
  } catch {
    return Response.json({ error: "bad-json" }, { status: 400 });
  }

  const view = buildView(job.snapshot, await eventsForJob(job.jobCode));
  const preview = isPreview(hashToken(token), typeof body.preview === "string" ? body.preview : undefined);
  return { job, view, preview, body };
}

/** Testo libero del cliente: una riga pulita, lunghezza limitata. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim()
    .slice(0, max);
}
