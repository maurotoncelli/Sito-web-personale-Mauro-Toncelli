import { cleanText, clientContext } from "@/lib/area/client-request";
import { addEvent, recentEventCount } from "@/lib/area/db";
import { fileUrl } from "@/lib/area/storage";

/**
 * Download. È QUI che si decide se un file si può scaricare: lo sblocco si
 * ricalcola a ogni richiesta dallo stato delle rate, il browser non conta.
 * Se è permesso, la risposta è un indirizzo che vale pochi minuti.
 *
 * Richieste possibili:
 * - `{ deliveryId, itemId, variant }`  un file, `web` (compresso) o `full` (intero)
 * - `{ deliveryId, zip: { variant, part } }`  tutto insieme
 * - `{ documentId }`  un documento (contratto, fattura…): sempre scaricabile
 */

type Ctx = { params: Promise<{ token: string }> };

const LINK_SECONDS = 15 * 60;
const ZIP_LINK_SECONDS = 6 * 3600;

export async function POST(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const c = await clientContext(req, token);
  if (c instanceof Response) return c;
  const { job, view, body, preview } = c;

  if (!preview && (await recentEventCount(job.jobCode, ["file_downloaded"], 60)) >= 3000) {
    return Response.json({ error: "too-many" }, { status: 429 });
  }

  const documentId = cleanText(body.documentId, 40);
  if (documentId) {
    const doc = job.snapshot.documents.find((d) => d.id === documentId);
    if (!doc) return Response.json({ error: "not-found" }, { status: 404 });
    const url = await fileUrl(doc.key, { expires: LINK_SECONDS, downloadName: doc.name });
    if (!preview) {
      await addEvent(job.jobCode, "file_downloaded", { documentId: doc.id, name: doc.name });
    }
    return Response.json({ url });
  }

  const delivery = view.deliveries.find((d) => d.id === cleanText(body.deliveryId, 40));
  if (!delivery) return Response.json({ error: "not-found" }, { status: 404 });
  if (delivery.expired) return Response.json({ error: "expired" }, { status: 410 });
  if (!delivery.unlocked) return Response.json({ error: "locked" }, { status: 402 });

  const zipRequest = body.zip as { variant?: unknown; part?: unknown } | undefined;
  if (zipRequest && typeof zipRequest === "object") {
    const zip = delivery.zips.find(
      (z) => z.variant === zipRequest.variant && z.part === Number(zipRequest.part)
    );
    if (!zip) return Response.json({ error: "not-found" }, { status: 404 });
    const url = await fileUrl(zip.key, { expires: ZIP_LINK_SECONDS, downloadName: zip.name });
    if (!preview) {
      await addEvent(job.jobCode, "file_downloaded", {
        deliveryId: delivery.id,
        zip: zip.variant,
        part: zip.part,
        name: zip.name,
        size: zip.size,
      });
    }
    return Response.json({ url });
  }

  const item = delivery.items.find((i) => i.id === cleanText(body.itemId, 60));
  const variant = body.variant === "full" ? "full" : "web";
  // Un file senza versione compressa (un PDF, un archivio) esiste solo intero.
  const ref = item?.variants[variant] ?? item?.variants.full ?? item?.variants.web;
  if (!item || !ref) return Response.json({ error: "not-found" }, { status: 404 });

  const url = await fileUrl(ref.key, {
    expires: item.kind === "video" ? ZIP_LINK_SECONDS : LINK_SECONDS,
    downloadName: downloadName(item.name, ref.key, variant),
  });
  if (!preview) {
    await addEvent(job.jobCode, "file_downloaded", {
      deliveryId: delivery.id,
      itemId: item.id,
      variant,
      name: item.name,
    });
  }
  return Response.json({ url });
}

/** Il nome originale, con l'estensione del file che si scarica davvero. */
function downloadName(original: string, key: string, variant: "web" | "full"): string {
  const ext = key.slice(key.lastIndexOf("."));
  const base = original.replace(/\.[^.]+$/, "");
  return variant === "web" ? `${base}_web${ext}` : `${base}${ext}`;
}
