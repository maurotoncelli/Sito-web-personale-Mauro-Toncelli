// node --import tsx --test scripts/test-web-requests.ts
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { POST } from "@/lib/area/api/c-webpath";
import { hashToken, previewSignature } from "@/lib/area/auth";
import { eventsForJob, upsertJob } from "@/lib/area/db";
import { buildView, todayInRome } from "@/lib/area/state";
import type { AreaSnapshot } from "@/lib/area/types";

test("Richieste web senza note o preventivo: ricevuta e conferma sono distinte", async (t) => {
  // Il processo di test non deve mai collegarsi al DB o alla posta del sito.
  delete process.env.AREA_DATABASE_URL;
  delete process.env.SMTP_HOST;
  const dir = mkdtempSync(join(tmpdir(), "area-web-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  process.env.AREA_DEV_DATA_DIR = dir;
  process.env.AREA_SYNC_SECRET = randomBytes(32).toString("hex");

  const token = randomBytes(16).toString("hex");
  const tokenHash = hashToken(token);
  const jobCode = "WEB-TEST";
  const snapshot: AreaSnapshot = {
    v: 1, jobCode, title: "Sito di prova", kind: "job", client: { name: "Test" },
    dates: {}, place: {}, currency: "EUR", contact: { name: "Test" },
    rates: [], deliveries: [], documents: [], updates: [], notes: [],
  };
  const publish = () => upsertJob({ jobCode, tokenHash, status: "published", lang: "it", snapshot });
  const post = (body: Record<string, unknown>) => POST(
    new Request("http://localhost/api/area", { method: "POST", body: JSON.stringify(body) }),
    { params: Promise.resolve({ token }) },
  );
  const request = { action: "request", name: "Ada", text: "Aggiorna il titolo." };
  await publish();
  assert.equal((await post(request)).status, 400, "il lavoro non è web");
  snapshot.webPath = {
    current: "layout", currentIndex: 0, steps: [], features: [], materials: [],
    revisions: { included: 1, used: 0, extraFrom: 100, rounds: [
      { id: "r1", n: 1, summary: "Titolo", status: "proposed" },
    ] },
    payments: { signaturePct: 40, layoutPct: 30, deliveryPct: 30, layoutAltDays: 10,
      deliveryMaxDays: 45, clientDelayDoesNotMovePayment: true },
    extras: [{ id: "e1", title: "Nuova pagina", amount: 200, status: "proposed" }],
    banners: { materialsDelay: false, textsLocked: false },
  };
  await publish();
  const preview = await post({ ...request, preview: previewSignature(tokenHash) });
  assert.equal((await preview.json()).preview, true);
  for (const invalid of [{ text: " " }, { text: "x".repeat(2001) }, { name: "" }]) {
    assert.equal((await post({ ...request, ...invalid })).status, 400);
  }
  assert.deepEqual(await eventsForJob(jobCode), []);

  const sent = await post(request);
  assert.equal(sent.status, 200);
  const events = await eventsForJob(jobCode);
  assert.equal(events.length, 1);
  assert.equal(events[0].type, "web_request_submitted");
  assert.equal(events[0].data.text, request.text);
  const view = buildView(snapshot, events);
  assert.deepEqual(view.webPath, { ...snapshot.webPath, lastRequestAt: (await sent.json()).at });
  assert.ok(!JSON.stringify(view).includes(request.text));

  const confirm = { action: "confirm-revision", name: "Ada", roundId: "r1" };
  assert.equal((await post(confirm)).status, 200);
  assert.equal((await (await post(confirm)).json()).already, true);
  const after = await eventsForJob(jobCode);
  assert.equal(after.length, 2);
  const round = buildView(snapshot, after).webPath?.revisions.rounds?.[0];
  assert.equal(round?.status, "confirmed");
  assert.equal(round?.confirmedBy, "Ada");
  assert.equal(round?.confirmedAt, todayInRome());
  for (let i = 0; i < 5; i++) assert.equal((await post(request)).status, 200);
  assert.equal((await post(request)).status, 429);
});
