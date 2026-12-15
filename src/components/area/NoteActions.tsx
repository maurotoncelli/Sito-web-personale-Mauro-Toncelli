"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AreaMessages } from "@/i18n/area/it";
import type { WebRequestKind } from "@/lib/area/types";
import { areaPost, buttonPrimary, buttonSecondary, inputClass, type AreaAuth } from "./api";

const NAME_KEY = "mt-area-name";

/**
 * Conferma o osservazione su un punto del brief, oppure richiesta sul sito
 * (inclusa / aggiuntiva / problema / generale). Una richiesta non conferma un punto.
 */
export function NoteActions({
  auth,
  noteId,
  canConfirm,
  webRequest,
  requestKind = "general",
  requestCta,
  requestHint,
  t,
}: {
  auth: AreaAuth;
  t: AreaMessages["notes"];
  requestKind?: WebRequestKind;
  requestCta?: string;
  requestHint?: string;
} & (
  | { webRequest: true; noteId?: never; canConfirm?: never }
  | { webRequest?: false; noteId: string; canConfirm: boolean }
)) {
  const router = useRouter();
  const [mode, setMode] = useState<"" | "ack" | "comment">("");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(NAME_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lettura una tantum dal dispositivo
      if (saved) setName(saved);
    } catch {}
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (name.trim().length < 2) {
      setError(t.nameError);
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (webRequest) {
        await areaPost(auth, "webpath", {
          action: "request",
          name: name.trim(),
          text,
          requestKind,
        });
      } else {
        await areaPost(auth, "note", { noteId, action: mode, name: name.trim(), text });
      }
      try {
        localStorage.setItem(NAME_KEY, name.trim());
      } catch {}
      setMode("");
      setText("");
      router.refresh();
    } catch {
      setError(t.error);
    } finally {
      setBusy(false);
    }
  }

  if (!mode) {
    return (
      <div className="mt-5 flex flex-wrap gap-3">
        {canConfirm && (
          <button type="button" className={buttonPrimary} onClick={() => setMode("ack")}>
            {t.confirmCta}
          </button>
        )}
        <button
          type="button"
          className={webRequest ? buttonSecondary : "text-[13px] font-medium tracking-[0.1em] uppercase underline underline-offset-4"}
          onClick={() => setMode("comment")}
        >
          {requestCta || t.commentCta}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-5 flex max-w-xl flex-col gap-4 border border-border bg-surface p-5">
      {mode === "ack" && <p className="text-sm text-muted">{t.confirmHint}</p>}
      {mode === "comment" && requestHint && <p className="text-sm text-muted">{requestHint}</p>}
      <label className="flex flex-col gap-2">
        <span className="text-[13px] font-medium tracking-[0.1em] uppercase">{t.yourName}</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          maxLength={80}
          required
          className={inputClass}
        />
      </label>
      {mode === "comment" && (
        <label className="flex flex-col gap-2">
          <span className="text-[13px] font-medium tracking-[0.1em] uppercase">{t.commentLabel}</span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            minLength={2}
            maxLength={2000}
            required
            className={inputClass}
          />
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={buttonPrimary} disabled={busy || (mode === "comment" && text.trim().length < 2)}>
          {mode === "ack" ? t.confirmCta : t.commentSend}
        </button>
        <button type="button" className={buttonSecondary} disabled={busy} onClick={() => setMode("")}>
          {t.cancel}
        </button>
      </div>
    </form>
  );
}
