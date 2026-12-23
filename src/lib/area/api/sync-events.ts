import { isSyncAuthorized } from "@/lib/area/auth";
import { areaEnabled, eventsAfter, purgeSignedContractRecords } from "@/lib/area/db";
import { contractPdfDays } from "@/lib/area/state";

/** FlowDesk → sito: «dammi gli eventi dopo l'ultimo che ho». */
export async function GET(req: Request) {
  if (!areaEnabled()) return Response.json({ error: "area-disabled" }, { status: 503 });
  if (!isSyncAuthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const after = (url.searchParams.get("after") ?? "0").replace(/\D/g, "") || "0";
  const limit = Math.min(500, Math.max(1, Number(url.searchParams.get("limit")) || 200));
  const events = await eventsAfter(after, limit);

  // FlowDesk passa di qui a ogni giro: è il momento in cui si tolgono dal sito
  // i dati personali delle firme non più necessari. Un errore qui non deve
  // fermare la lettura degli eventi.
  try {
    await purgeSignedContractRecords(contractPdfDays());
  } catch (err) {
    console.error("contract purge failed:", err);
  }

  // FlowDesk conserva la copia precedente finché il sito non supporta le guide.
  return Response.json({ events, more: events.length === limit, serviceGuides: 1 });
}
