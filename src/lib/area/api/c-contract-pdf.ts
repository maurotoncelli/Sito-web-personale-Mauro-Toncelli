import { createHash } from "node:crypto";
import { isLocale } from "@/i18n";
import { isPreview, jobFromToken } from "@/lib/area/auth";
import { generateContractPdf } from "@/lib/area/contract-pdf";
import { eventsForJob } from "@/lib/area/db";
import { buildView, signedContractRecord } from "@/lib/area/state";

/**
 * Scarica il PDF del contratto dalla pagina del cliente.
 * - Se non è ancora firmato: genera e scarica la bozza / modello in bianco.
 * - Se è già firmato: genera il PDF definitivo con dati, scelte, firme
 *   disegnate e attestazione di firma elettronica (SHA-256). Si può fare solo
 *   per i giorni previsti (`contractPdfDays`): dopo, i dati completi della
 *   firma non sono più online e la risposta è 410. La copia resta nell'email
 *   di conferma e in FlowDesk.
 */

type Ctx = { params: Promise<{ token: string }> };

function sha(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export async function GET(req: Request, ctx: Ctx) {
  const { token } = await ctx.params;
  const job = await jobFromToken(token);
  if (!job) return new Response("not-found", { status: 404 });

  const url = new URL(req.url);
  const previewSig = url.searchParams.get("anteprima") ?? undefined;
  const preview = isPreview(job.tokenHash, previewSig);
  if (job.status === "suspended" && !preview) return new Response("not-found", { status: 404 });

  const events = await eventsForJob(job.jobCode);
  const view = buildView(job.snapshot, events);
  const contract = view.snapshot.contract;
  if (!contract || view.contract.status === "none") return new Response("not-found", { status: 404 });

  const localeParam = url.searchParams.get("locale") ?? "";
  const locale = isLocale(localeParam) ? localeParam : job.lang;

  let signed = null;
  if (view.contract.status === "signed") {
    const full = signedContractRecord(view.snapshot, events);
    if (!full) return new Response("expired", { status: 410 });
    // Il PDF deve dire esattamente quello che è stato firmato: se la copia
    // della firma o il testo del contratto non corrispondono più alle
    // impronte registrate, non si genera nulla.
    if (sha(full.recordJson) !== full.signed.recordHash) return new Response("mismatch", { status: 409 });
    if (full.bodyHash && sha(contract.bodyMarkdown) !== full.bodyHash) {
      return new Response("mismatch", { status: 409 });
    }
    signed = full.signed;
  }

  const pdfBytes = await generateContractPdf(view.snapshot, contract, signed, locale);
  const suffix = signed ? "firmato" : "bozza";
  const filename = `Contratto_${view.snapshot.jobCode}_${suffix}.pdf`;

  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
