import { isSyncAuthorized, previewSignature } from "@/lib/area/auth";
import { areaEnabled, ping } from "@/lib/area/db";
import { storageDriver } from "@/lib/area/storage";
import { stripeEnabled } from "@/lib/area/stripe";

/** FlowDesk → sito: controllo che l'area risponda e con quali pezzi accesi. */
export async function GET(req: Request) {
  if (!areaEnabled()) return Response.json({ error: "area-disabled" }, { status: 503 });
  if (!isSyncAuthorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });

  // Con ?tokenHash=… restituisce anche la firma per «Apri come cliente».
  const tokenHash = new URL(req.url).searchParams.get("tokenHash");
  return Response.json({
    ok: await ping(),
    storage: storageDriver(),
    stripe: stripeEnabled(),
    preview: tokenHash && /^[a-f0-9]{64}$/.test(tokenHash) ? previewSignature(tokenHash) : undefined,
  });
}
