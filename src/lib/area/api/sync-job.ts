import { isSyncAuthorized } from "@/lib/area/auth";
import { areaEnabled, deleteJob, latestEventId, upsertJob } from "@/lib/area/db";
import { deletePrefix } from "@/lib/area/storage";
import { STATE_EVENT_TYPES, type AreaSnapshot } from "@/lib/area/types";
import { isJobCode, jobPrefix, validateSnapshot } from "@/lib/area/validate";

/**
 * FlowDesk → sito: scrive (PUT) o toglie (DELETE) la copia di un lavoro.
 *
 * Regola "prima si legge, poi si scrive": FlowDesk dichiara l'ultimo evento
 * che conosce. Se online ce n'è uno più recente che cambia lo stato (un
 * pagamento, una conferma), la scrittura è rifiutata con 409 e FlowDesk deve
 * prima rileggere gli eventi.
 */

type Ctx = { params: Promise<{ code: string }> };

const MAX_BODY_BYTES = 4_000_000;

export async function PUT(req: Request, ctx: Ctx) {
  if (!areaEnabled()) return Response.json({ error: "area-disabled" }, { status: 503 });
  if (!isSyncAuthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { code } = await ctx.params;
  if (!isJobCode(code)) return Response.json({ error: "bad-job-code" }, { status: 400 });

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) return Response.json({ error: "too-large" }, { status: 413 });
  let body: {
    tokenHash?: string;
    status?: string;
    lang?: string;
    lastEventId?: string | number;
    snapshot?: AreaSnapshot;
  };
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "bad-json" }, { status: 400 });
  }

  if (!body.tokenHash || !/^[a-f0-9]{64}$/.test(body.tokenHash)) {
    return Response.json({ error: "bad-token-hash" }, { status: 400 });
  }
  const problem = validateSnapshot(code, body.snapshot);
  if (problem) return Response.json({ error: "bad-snapshot", detail: problem }, { status: 422 });

  const known = BigInt(String(body.lastEventId ?? "0").replace(/\D/g, "") || "0");
  const latest = BigInt(await latestEventId(code, STATE_EVENT_TYPES));
  if (latest > known) {
    return Response.json({ error: "events-pending", latestEventId: latest.toString() }, { status: 409 });
  }

  const revision = await upsertJob({
    jobCode: code,
    tokenHash: body.tokenHash,
    status: body.status === "suspended" ? "suspended" : "published",
    lang: typeof body.lang === "string" ? body.lang.slice(0, 5) : "it",
    snapshot: body.snapshot!,
  });
  return Response.json({ ok: true, revision });
}

export async function DELETE(req: Request, ctx: Ctx) {
  if (!areaEnabled()) return Response.json({ error: "area-disabled" }, { status: 503 });
  if (!isSyncAuthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });
  const { code } = await ctx.params;
  if (!isJobCode(code)) return Response.json({ error: "bad-job-code" }, { status: 400 });

  // Prima la riga (il link smette subito di funzionare), poi i file.
  await deleteJob(code);
  const files = await deletePrefix(jobPrefix(code));
  return Response.json({ ok: true, files });
}
