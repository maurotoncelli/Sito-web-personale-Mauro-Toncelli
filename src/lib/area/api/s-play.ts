import { weddingShowcaseFilms } from "@/data/wedding-showcase";
import { cleanText } from "@/lib/area/client-request";
import { isShowcaseToken } from "@/lib/area/showcase";
import { fileUrl } from "@/lib/area/storage";

/**
 * Vetrina privata matrimoni: firma l'indirizzo di un film SOLO quando il
 * visitatore preme play. I byte passano direttamente da Cloudflare R2 con
 * supporto Range, senza passare da Vercel e senza caricare nulla prima del play.
 *
 *   POST /api/area/s/<token>/play
 *   { videoId } → { url, expires }
 */

type Ctx = { params: Promise<{ token: string }> };

const PLAY_SECONDS = 6 * 3600;

export async function POST(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  if (!isShowcaseToken(token)) {
    return Response.json({ error: "not-found" }, { status: 404 });
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed: unknown = await req.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      body = parsed as Record<string, unknown>;
    }
  } catch {
    return Response.json({ error: "bad-json" }, { status: 400 });
  }

  const videoId = cleanText(body.videoId, 60);
  const film = weddingShowcaseFilms.find((f) => f.id === videoId);
  if (!film) {
    return Response.json({ error: "not-found" }, { status: 404 });
  }

  // Niente downloadName: riproduzione inline, con Range per saltare avanti.
  const url = await fileUrl(film.videoKey, { expires: PLAY_SECONDS });
  return Response.json({ url, expires: PLAY_SECONDS });
}
