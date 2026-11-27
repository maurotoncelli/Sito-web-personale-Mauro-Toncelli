import { isSyncAuthorized } from "@/lib/area/auth";
import { areaEnabled, eventsAfter } from "@/lib/area/db";

/** FlowDesk → sito: «dammi gli eventi dopo l'ultimo che ho». */
export async function GET(req: Request) {
  if (!areaEnabled()) return Response.json({ error: "area-disabled" }, { status: 503 });
  if (!isSyncAuthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const after = (url.searchParams.get("after") ?? "0").replace(/\D/g, "") || "0";
  const limit = Math.min(500, Math.max(1, Number(url.searchParams.get("limit")) || 200));
  const events = await eventsAfter(after, limit);
  return Response.json({ events, more: events.length === limit });
}
