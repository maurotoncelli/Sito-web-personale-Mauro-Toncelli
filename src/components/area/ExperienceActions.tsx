"use client";

import { useState, type FormEvent } from "react";
import type { ExperienceCopy } from "@/i18n/area/experience";
import { isRtlLocale } from "@/i18n/config";
import { feedbackTextLimit, ratingKeys, type AreaGuide, type FeedbackRatings } from "@/lib/area/types";
import { areaPost, buttonPrimary, inputClass, type AreaAuth } from "./api";

type ActionProps = { auth: AreaAuth; t: ExperienceCopy; error: string; previewNote: string };

export function SharedChecklist({
  auth, t, error, previewNote, checklist, checked, lang,
}: ActionProps & Pick<AreaGuide, "checklist" | "checked" | "lang">) {
  const [done, setDone] = useState(checked);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function toggle(id: string, checked: boolean) {
    if (status === "saving") return;
    const previous = done;
    setDone(checked ? [...done, id] : done.filter((item) => item !== id));
    setStatus("saving");
    try {
      await areaPost(auth, "guide", { id, checked });
      setStatus("saved");
    } catch {
      setDone(previous);
      setStatus("error");
    }
  }

  return (
    <div className="self-start border border-border bg-surface p-5 md:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-lg">{t.checklist}</h3>
        <span dir="ltr" className="tabular-nums">{done.length} / {checklist.length}</span>
      </div>
      <p className="mt-2 text-sm">{t.shared}</p>
      <ul className="mt-5 divide-y divide-border border-y border-border" lang={lang} dir={isRtlLocale(lang) ? "rtl" : "ltr"}>
        {checklist.map(({ id, label }) => (
          <li key={id}>
            <label className="flex min-h-12 cursor-pointer items-start gap-3 py-3 hover:underline underline-offset-4">
              <input type="checkbox" value={id} checked={done.includes(id)}
                aria-disabled={status === "saving"}
                onChange={(e) => toggle(id, e.currentTarget.checked)}
                className="mt-0.5 size-5 shrink-0 cursor-pointer accent-foreground focus-visible:outline-2 focus-visible:outline-offset-4" />
              {label}
            </label>
          </li>
        ))}
      </ul>
      <p role="status" className="mt-2 min-h-5 text-sm">
        {status === "saving" && t.saving}
        {status === "saved" && (auth.preview ? previewNote : t.saved)}
        {status === "error" && error}
      </p>
    </div>
  );
}

export function PrivateFeedback({
  auth, t, error, previewNote, privacyLabel, received,
}: ActionProps & { privacyLabel: string; received: boolean }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || sent || received) return;
    const form = new FormData(event.currentTarget);
    const text = String(form.get("text") ?? "").trim();
    const ratings: FeedbackRatings = {};
    for (const key of ratingKeys) {
      const value = form.get(key);
      if (value) ratings[key] = Number(value);
    }
    if (!text && !Object.keys(ratings).length) {
      setProblem(t.empty);
      return;
    }
    setProblem("");
    setBusy(true);
    try {
      const result = await areaPost<{ feedbackReceived?: boolean; preview?: boolean }>(auth, "feedback", { text, ratings });
      if (result.feedbackReceived || result.preview) setSent(true);
      else setProblem(error);
    } catch {
      setProblem(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-w-0">
      <h3 className="text-lg">{t.feedback}</h3>
      <div role="status">
        {(received || sent) && (
          <p className="mt-3 border-s-2 border-emerald-600 ps-4">
            {sent && auth.preview ? previewNote : t.received}
          </p>
        )}
      </div>
      {!received && !sent && (
        <form method="post" autoComplete="off" onSubmit={submit} aria-busy={busy}>
          <p className="mt-3 text-muted">{t.invitation}{" "}
            <a href={`/${auth.locale}/area/privacy`} target="_blank" rel="noopener noreferrer"
              className="underline underline-offset-4 hover:text-foreground">{privacyLabel}</a>
          </p>
          <fieldset disabled={busy} className="mt-6 min-w-0">
            <label htmlFor="feedback-text" className="font-medium">{t.comment}</label>
            <textarea id="feedback-text" name="text" rows={4} maxLength={feedbackTextLimit} dir="auto"
              className={`${inputClass} mt-2 block resize-y focus-visible:outline-2`} />
            <p id="feedback-scale" className="mt-5 mb-3 text-sm text-muted">{t.scale}</p>
            {ratingKeys.map((key) => (
              <div key={key} role="radiogroup" aria-labelledby={`label-${key}`} aria-describedby="feedback-scale"
                className="flex flex-wrap items-center justify-between gap-x-3 border-t border-border py-2">
                <span id={`label-${key}`} className="py-2 font-medium">{t.labels[key]}</span>
                <div className="grid w-full max-w-72 grid-cols-6">
                  {[1, 2, 3, 4, 5, ""].map((value) => (
                    <label key={value} className="group relative cursor-pointer" title={value === "" ? t.skip : undefined}>
                      <input type="radio" name={key} value={value} aria-label={value === "" ? t.skip : String(value)}
                        className="peer absolute inset-0 size-full cursor-pointer opacity-0" />
                      <span aria-hidden="true"
                        className="flex min-h-11 items-center justify-center border border-transparent group-hover:border-foreground peer-checked:bg-foreground peer-checked:text-background peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
                        {value || "–"}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>
          {problem && <p role="alert" className="mt-4">{problem}</p>}
          <button type="submit" disabled={busy} className={`${buttonPrimary} mt-6 max-w-full`}>
            {busy ? t.saving : t.send}
          </button>
        </form>
      )}
    </div>
  );
}
