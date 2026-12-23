// node --import tsx --test scripts/test-area-experience.ts
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { POST, PUT, GET } from "@/app/api/area/[...path]/route";
import { PrivateFeedback } from "@/components/area/ExperienceActions";
import { GuideSection } from "@/components/area/GuideSection";
import { experienceCopy } from "@/i18n/area/experience";
import { getAreaPrivacy } from "@/i18n/area/privacy";
import { locales } from "@/i18n/config";
import { hashToken, previewSignature } from "@/lib/area/auth";
import { addEvent, eventsForJob } from "@/lib/area/db";
import { buildView } from "@/lib/area/state";
import type { AreaEvent, AreaGuide, AreaSnapshot } from "@/lib/area/types";
import { validateSnapshot } from "@/lib/area/validate";

const jobCode = "MT26-0012";
const id = "a".repeat(24);
const other = "b".repeat(24);
const reviewUrl = "https://g.page/r/example/review";
const guide: AreaGuide = {
  key: "siti-web", lang: "it", title: "Guida", intro: "Iniziamo.",
  sections: [{ title: "Le immagini", text: "Prepara i file." }],
  faq: [{ question: "Quale formato?", answer: "WebP" }],
  checklist: [{ id, label: "File" }, { id: other, label: "Testi" }], checked: [id],
};
const closing = { delivered: true, settled: true, reviewUrl, feedbackReceived: false };
const snapshot: AreaSnapshot = {
  v: 1, jobCode, title: "Prova", kind: "job", client: { name: "Test" },
  dates: {}, place: {}, contact: { name: "Test" }, currency: "EUR",
  rates: [], notes: [], updates: [], documents: [], deliveries: [], guide, closing,
};
const event = (type: AreaEvent["type"], data: AreaEvent["data"]): AreaEvent =>
  ({ jobCode, type, data, id: "1", createdAt: "2026-12-23T10:00:00Z" });

test("Compatibilità, limiti della guida, id univoci e soli link Google ammessi", () => {
  const validate = (fields: Record<string, unknown>) => validateSnapshot(jobCode, { ...snapshot, ...fields });
  assert.equal(validate({ guide: undefined, closing: undefined }), null);
  assert.equal(validate({}), null);
  for (const host of ["g.page", "google.com", "www.google.com", "search.google.com", "maps.app.goo.gl", "maps.google.com", "goo.gl"]) {
    assert.equal(validate({ closing: { ...closing, reviewUrl: `https://${host}/r` } }), null);
  }
  for (const url of ["http://google.com", "https://a:b@google.com", "https://google.com.test", "https://test.google.com", "javascript:1", "/r", "", 1]) {
    assert.ok(validate({ closing: { ...closing, reviewUrl: url } }));
  }
  assert.ok(validate({ privateFeedback: { text: "private" } }));
  for (const invalid of [{ feedbackReceived: 1 }, { settled: "true" }, { delivered: null }, { text: "private" }, { ratings: {} }]) {
    assert.ok(validate({ closing: { ...closing, ...invalid } }));
  }
  for (const invalid of [
    { key: "a".repeat(33) }, { key: "siti web" }, { lang: "jp" }, { title: "a".repeat(161) },
    { intro: "a".repeat(1501) }, { sections: Array(13).fill(guide.sections[0]) }, { sections: [null] },
    { sections: [{ title: "a".repeat(161), text: "ok" }] }, { sections: [{ title: "ok", text: "a".repeat(3001) }] },
    { faq: Array(17).fill(guide.faq[0]) }, { faq: [{ question: "a".repeat(241), answer: "ok" }] },
    { faq: [{ question: "ok", answer: "a".repeat(2001) }] }, { checklist: Array(21).fill(guide.checklist[0]) },
    { checklist: [{ id, label: "a".repeat(241) }] }, { checklist: [{ id: "x".repeat(24), label: "ok" }], checked: [] },
    { checklist: [guide.checklist[0], guide.checklist[0]] }, { checked: [id, id] }, { checked: ["c".repeat(24)] },
  ]) assert.ok(validate({ guide: { ...guide, ...invalid } }));
});

test("Guida solo dopo conferma, spunte versionate e recensione indipendente ma non prima del saldo", () => {
  const open: AreaSnapshot = {
    ...snapshot, kind: "quote", closing: { ...closing, delivered: false },
    quote: { items: [], min: 0, max: 0, accept: { open: true, version: "v1", clientType: "business", plan: [], documents: [] } },
    contract: { open: true, version: "v1", title: "Test", providerLines: [], signersCount: 1, signerRoles: ["A"], bodyMarkdown: "Test" },
  };
  assert.equal(buildView(open, []).snapshot.guide, undefined);
  assert.equal(buildView(open, []).snapshot.closing, undefined);
  for (const type of ["quote_accepted", "contract_signed"] as const) {
    assert.ok(buildView(open, [event(type, { version: "v1" })]).snapshot.guide);
  }
  const action = (id: string, checked: boolean) => event("guide_checked", { id, checked });
  const view = buildView(snapshot, [action(other, true), action(id, false), action("c".repeat(24), true)]);
  assert.deepEqual(view.snapshot.guide?.checked, [other]);
  assert.deepEqual(guide.checked, [id]);
  const feedback = event("private_feedback", { text: "SECRET", ratings: { overall: 1 } });
  const received = buildView(snapshot, [feedback]);
  assert.deepEqual(received.snapshot.closing, { ...closing, feedbackReceived: true });
  assert.doesNotMatch(JSON.stringify(received), /SECRET|ratings/);
  const unpaid: AreaSnapshot = {
    ...snapshot, rates: [{ id: "r", amount: 100, label: "Saldo", dueDate: null, payable: true, status: "unpaid", reference: "r" }],
  };
  const paid = event("payment_succeeded", { rateId: "r" });
  assert.equal(buildView(unpaid, [paid]).snapshot.closing?.reviewUrl, reviewUrl);
  for (const events of [[], [event("transfer_declared", { rateId: "r" })], [paid, event("payment_refunded", { rateId: "r" })]]) {
    assert.ok(!JSON.stringify(buildView(unpaid, events)).includes(reviewUrl));
  }
  assert.ok(!buildView({ ...snapshot, closing: { ...closing, settled: false } }, []).snapshot.closing?.reviewUrl);
  assert.ok(!buildView({ ...snapshot, closing: { ...closing, reviewUrl: "https://example.org" } }, []).snapshot.closing?.reviewUrl);
});

test("Output HTML nelle otto lingue: FAQ, direzione della guida, voti e sola ricevuta", () => {
  for (const locale of locales) {
    const t = experienceCopy[locale];
    const privacy = getAreaPrivacy(locale);
    assert.ok(privacy.version.includes("4"));
    const props = { auth: { token: "test", locale }, t, error: "error", previewNote: "preview" };
    const html = renderToStaticMarkup(createElement(GuideSection, { ...props, guide: { ...guide, lang: locale } }));
    assert.ok(html.includes(`<details`) && html.includes(`dir="${locale === "ar" ? "rtl" : "ltr"}"`));
    assert.equal(html.match(/type="checkbox"/g)?.length, 2);
    const form = (received: boolean) => renderToStaticMarkup(createElement(PrivateFeedback, {
      ...props, received, privacyLabel: privacy.linkLabel,
    }));
    assert.equal(form(false).match(/role="radiogroup"/g)?.length, 5);
    assert.ok(form(false).includes(`/${locale}/area/privacy`));
    assert.ok(!form(true).includes("<form") && form(true).includes(t.received));
  }
});

test("API su PGlite temporaneo: anteprima, sync, limiti e invio concorrente", async (t) => {
  delete process.env.AREA_DATABASE_URL;
  delete process.env.SMTP_HOST;
  (globalThis as { __areaDb?: unknown }).__areaDb = undefined;
  const dir = mkdtempSync(join(tmpdir(), "area-guide-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  process.env.AREA_DEV_DATA_DIR = dir;
  process.env.AREA_SYNC_SECRET = randomBytes(32).toString("hex");
  const token = randomBytes(16).toString("hex");
  const tokenHash = hashToken(token);
  const preview = previewSignature(tokenHash);
  const headers = { authorization: `Bearer ${process.env.AREA_SYNC_SECRET}` };
  const ctx = (...path: string[]) => ({ params: Promise.resolve({ path }) });
  const publish = (data: AreaSnapshot, lastEventId = "0") => PUT(new Request("http://localhost/", {
    method: "PUT", headers, body: JSON.stringify({ tokenHash, snapshot: data, lastEventId }),
  }), ctx("sync", "jobs", jobCode));
  const post = (name: string, data: object) => POST(new Request("http://localhost/", {
    method: "POST", headers: { "content-type": "application/json", "x-real-ip": "127.0.0.1" }, body: JSON.stringify(data),
  }), ctx("c", token, name));
  const check = { id, checked: false };
  const feedback = { text: "SECRET", ratings: { quality: 1, overall: 2 } };
  assert.equal((await publish({ ...snapshot, kind: "quote", closing: undefined })).status, 200);
  assert.equal((await post("guide", check)).status, 409);
  assert.equal((await post("feedback", feedback)).status, 409);
  const delivered = { ...snapshot, closing: { ...closing, settled: false } };
  assert.equal((await publish(delivered)).status, 200);
  assert.ok((await (await post("guide", { ...check, preview })).json()).preview);
  assert.ok((await (await post("feedback", { ...feedback, preview })).json()).preview);
  for (const body of [{ ...check, checked: 1 }, { ...check, id: "c".repeat(24) }, { ...check, preview: "wrong" }]) {
    assert.equal((await post("guide", body)).status, 400);
  }
  for (const body of [
    {}, { text: " " }, { text: "x".repeat(2001) }, { text: "a", preview: "wrong" }, { ratings: [] },
    { ratings: { quality: "1" } }, { ratings: { overall: 1.2 } }, { ratings: { timing: 6 } },
    { ratings: { quality: 0 } }, { ratings: { unknown: 5 } }, { ratings: { constructor: 2 } },
  ]) assert.equal((await post("feedback", body)).status, 400);
  assert.equal((await post("feedback", { text: "x".repeat(5000) })).status, 413);
  assert.deepEqual(await eventsForJob(jobCode), []);
  assert.equal((await post("guide", { ...check, name: "Ignored" })).status, 200);
  assert.equal((await publish(snapshot)).status, 409);
  const afterCheck = await eventsForJob(jobCode);
  assert.deepEqual(afterCheck[0].data, check);
  const results = await Promise.all([post("feedback", feedback), post("feedback", feedback)]);
  for (const res of results) assert.deepEqual(await res.json(), { ok: true, feedbackReceived: true });
  assert.equal((await post("feedback", { text: "retry" })).status, 200);
  assert.equal((await publish(snapshot, afterCheck[0].id)).status, 409);
  const local = await eventsForJob(jobCode);
  assert.equal(local.length, 2);
  assert.deepEqual(local[1].data, {});
  assert.equal(buildView(delivered, local).snapshot.closing?.feedbackReceived, true);
  assert.equal((await GET(new Request("http://localhost/"), ctx("sync", "events"))).status, 401);
  const { events } = await (await GET(new Request("http://localhost/", { headers }), ctx("sync", "events"))).json();
  assert.deepEqual(events.map((e: AreaEvent) => [e.type, e.data]), [["guide_checked", check], ["private_feedback", feedback]]);
  assert.equal((await publish(snapshot, local[1].id)).status, 200);
  for (let i = 1; i < 120; i++) await addEvent(jobCode, "guide_checked", check);
  assert.equal((await post("guide", check)).status, 429);
});
