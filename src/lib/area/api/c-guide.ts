import { cleanText, clientContext } from "../client-request";
import { addEvent, recentEventCount, saveFeedback } from "../db";
import { feedbackTextLimit, ratingKeys, type FeedbackRatings } from "../types";

const badRequest = () => Response.json({ error: "invalid" }, { status: 400 });
const unavailable = () => Response.json({ error: "unavailable" }, { status: 409 });

export async function postGuide(req: Request, token: string) {
  const c = await clientContext(req, token, 512);
  if (c instanceof Response) return c;
  const guide = c.view.snapshot.guide;
  if (!guide) return unavailable();
  const { id, checked, preview } = c.body;
  if ((preview !== undefined && !c.preview) || typeof checked !== "boolean"
    || !guide.checklist.some((item) => item.id === id)) return badRequest();
  if (c.preview) return Response.json({ ok: true, preview: true });
  if ((await recentEventCount(c.job.jobCode, ["guide_checked"], 60)) >= 120) {
    return Response.json({ error: "too-many" }, { status: 429 });
  }
  await addEvent(c.job.jobCode, "guide_checked", { id, checked });
  return Response.json({ ok: true });
}

function parseFeedback({ text = "", ratings = {} }: Record<string, unknown>) {
  if (typeof text !== "string" || text.length > feedbackTextLimit
    || !ratings || typeof ratings !== "object" || Array.isArray(ratings)) return null;
  const clean = cleanText(text, feedbackTextLimit);
  const scores: FeedbackRatings = {};
  for (const [key, value] of Object.entries(ratings)) {
    const field = ratingKeys.find((k) => k === key);
    if (!field || typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 5) return null;
    scores[field] = value;
  }
  if (!clean && !Object.keys(scores).length) return null;
  return { text: clean, ratings: scores };
}

export async function postFeedback(req: Request, token: string) {
  const c = await clientContext(req, token, 5000);
  if (c instanceof Response) return c;
  const closing = c.view.snapshot.closing;
  if (!closing) return unavailable();
  const data = parseFeedback(c.body);
  if (!data || (c.body.preview !== undefined && !c.preview)) return badRequest();
  if (c.preview) return Response.json({ ok: true, preview: true });
  if (!closing.feedbackReceived) await saveFeedback(c.job.jobCode, data);
  // Stessa ricevuta anche su retry. Nessun testo, voto o dato di chi invia.
  return Response.json({ ok: true, feedbackReceived: true });
}
