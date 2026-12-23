import * as contract from "@/lib/area/api/c-contract";
import * as contractPdf from "@/lib/area/api/c-contract-pdf";
import * as download from "@/lib/area/api/c-download";
import { postFeedback, postGuide } from "@/lib/area/api/c-guide";
import * as note from "@/lib/area/api/c-note";
import * as pay from "@/lib/area/api/c-pay";
import * as play from "@/lib/area/api/c-play";
import * as quote from "@/lib/area/api/c-quote";
import * as showcasePlay from "@/lib/area/api/s-play";
import * as transfer from "@/lib/area/api/c-transfer";
import * as webpath from "@/lib/area/api/c-webpath";
import * as devBlob from "@/lib/area/api/dev-blob";
import * as stripeWebhook from "@/lib/area/api/stripe-webhook";
import * as syncEvents from "@/lib/area/api/sync-events";
import * as syncJob from "@/lib/area/api/sync-job";
import * as syncPing from "@/lib/area/api/sync-ping";
import * as syncUploads from "@/lib/area/api/sync-uploads";

/**
 * Tutte le chiamate dell'area clienti passano da questo unico ingresso.
 *
 * Il piano gratuito di Vercel ammette al massimo 12 funzioni per
 * pubblicazione e ogni file `route.ts` ne conta una: undici ingressi separati
 * facevano fallire la pubblicazione. Gli indirizzi restano identici, il codice
 * di ogni chiamata sta in `src/lib/area/api/`.
 *
 *   /api/area/c/<token>/download | note | pay | play | quote | transfer   POST
 *   /api/area/c/<token>/guide | feedback | webpath | contract              POST
 *   /api/area/s/<token>/play                                              POST
 *   /api/area/sync/ping, /sync/events                               GET
 *   /api/area/sync/uploads                                          POST, DELETE
 *   /api/area/sync/jobs/<codice>                                    PUT, DELETE
 *   /api/area/stripe/webhook                                        POST
 *   /api/area/dev-blob/<chiave…>                                    GET, PUT (solo in locale)
 */

type Method = "GET" | "POST" | "PUT" | "DELETE";
type Route = Partial<Record<Method, (req: Request) => Response | Promise<Response>>>;
type Ctx = { params: Promise<{ path: string[] }> };

function resolve(path: string[]): Route | null {
  const [area, first, second] = path;

  if (area === "c" && path.length === 3) {
    const ctx = { params: Promise.resolve({ token: first }) };
    switch (second) {
      case "contract":
        return { POST: (req) => contract.POST(req, ctx) };
      case "contract-pdf":
        return { GET: (req) => contractPdf.GET(req, ctx) };
      case "download":
        return { POST: (req) => download.POST(req, ctx) };
      case "guide":
        return { POST: (req) => postGuide(req, first) };
      case "feedback":
        return { POST: (req) => postFeedback(req, first) };
      case "note":
        return { POST: (req) => note.POST(req, ctx) };
      case "pay":
        return { POST: (req) => pay.POST(req, ctx) };
      case "play":
        return { POST: (req) => play.POST(req, ctx) };
      case "quote":
        return { POST: (req) => quote.POST(req, ctx) };
      case "transfer":
        return { POST: (req) => transfer.POST(req, ctx) };
      case "webpath":
        return { POST: (req) => webpath.POST(req, ctx) };
      default:
        return null;
    }
  }

  if (area === "s" && path.length === 3 && second === "play") {
    const ctx = { params: Promise.resolve({ token: first }) };
    return { POST: (req) => showcasePlay.POST(req, ctx) };
  }

  if (area === "sync") {
    if (path.length === 2) {
      switch (first) {
        case "ping":
          return { GET: syncPing.GET };
        case "events":
          return { GET: syncEvents.GET };
        case "uploads":
          return { POST: syncUploads.POST, DELETE: syncUploads.DELETE };
        default:
          return null;
      }
    }
    if (path.length === 3 && first === "jobs") {
      const ctx = { params: Promise.resolve({ code: second }) };
      return {
        PUT: (req) => syncJob.PUT(req, ctx),
        DELETE: (req) => syncJob.DELETE(req, ctx),
      };
    }
    return null;
  }

  if (area === "stripe" && first === "webhook" && path.length === 2) {
    return { POST: stripeWebhook.POST };
  }

  if (area === "dev-blob" && path.length >= 2) {
    const ctx = { params: Promise.resolve({ key: path.slice(1) }) };
    return {
      GET: (req) => devBlob.GET(req, ctx),
      PUT: (req) => devBlob.PUT(req, ctx),
    };
  }

  return null;
}

async function handle(method: Method, req: Request, ctx: Ctx): Promise<Response> {
  const { path } = await ctx.params;
  const route = resolve(path);
  if (!route) return new Response(null, { status: 404 });
  const handler = route[method];
  if (!handler) {
    return new Response(null, { status: 405, headers: { Allow: Object.keys(route).join(", ") } });
  }
  return handler(req);
}

export const GET = (req: Request, ctx: Ctx) => handle("GET", req, ctx);
export const POST = (req: Request, ctx: Ctx) => handle("POST", req, ctx);
export const PUT = (req: Request, ctx: Ctx) => handle("PUT", req, ctx);
export const DELETE = (req: Request, ctx: Ctx) => handle("DELETE", req, ctx);
