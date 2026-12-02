import { cleanText, clientContext } from "@/lib/area/client-request";
import { fileUrl } from "@/lib/area/storage";

/**
 * Indirizzo per GUARDARE un video, non per scaricarlo. Il film non sta
 * nell'HTML della pagina: parte solo quando il cliente preme play, e solo se
 * in quel momento la consegna è sbloccata. Lo sblocco si ricalcola qui, come
 * per il download: il browser non conta.
 *
 * L'indirizzo vale qualche ora e serve la riproduzione a pezzi (Range), così
 * il cliente scarica solo la parte che sta guardando e può saltare avanti.
 *
 *   { deliveryId, itemId }  → { url, expires }   (expires: secondi di validità)
 */

type Ctx = { params: Promise<{ token: string }> };

// Come i download dei video: un film lungo non deve scadere a metà visione.
const PLAY_SECONDS = 6 * 3600;

export async function POST(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const c = await clientContext(req, token);
  if (c instanceof Response) return c;
  const { view, body } = c;

  const delivery = view.deliveries.find((d) => d.id === cleanText(body.deliveryId, 40));
  if (!delivery) return Response.json({ error: "not-found" }, { status: 404 });
  if (delivery.expired) return Response.json({ error: "expired" }, { status: 410 });

  const item = delivery.items.find((i) => i.id === cleanText(body.itemId, 60));
  if (!item || item.kind !== "video") return Response.json({ error: "not-found" }, { status: 404 });

  // Sbloccata: la versione da guardare (web, o l'originale se non c'è una copia
  // leggera). Bloccata: solo l'anteprima con filigrana.
  const v = item.variants;
  const ref = delivery.unlocked ? (v.web ?? v.preview ?? v.full) : v.preview;
  if (!ref) return Response.json({ error: "not-found" }, { status: 404 });

  // Niente downloadName: l'indirizzo è per la riproduzione, non per il salvataggio.
  const url = await fileUrl(ref.key, { expires: PLAY_SECONDS });
  // La durata serve al lettore: Safari non segnala un indirizzo scaduto, quindi
  // il lettore lo rinnova da solo quando il tempo è passato.
  return Response.json({ url, expires: PLAY_SECONDS });
}
