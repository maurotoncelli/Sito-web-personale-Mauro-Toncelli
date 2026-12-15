"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { AreaMessages } from "@/i18n/area";
import { areaPost, buttonPrimary, buttonSecondary, inputClass, type AreaAuth } from "./api";

const NAME_KEY = "mt-area-name";

type Mode = "" | "layout" | "texts" | "revision" | "accept-extra" | "reject-extra";

/**
 * Pulsanti del cliente sul percorso siti: approva layout/testi, conferma
 * una revisione, risponde agli extra. Solo da questa Area Clienti.
 */
export function WebPathActions({
  auth,
  t,
  canApproveLayout,
  canApproveTexts,
  revisionRoundId,
  revisionRoundN,
  extraId,
  extraTitle,
  extraAmount,
  extraIsRevision,
  formatAmount,
}: {
  auth: AreaAuth;
  t: AreaMessages["webPath"];
  canApproveLayout?: boolean;
  canApproveTexts?: boolean;
  revisionRoundId?: string;
  revisionRoundN?: number;
  extraId?: string;
  extraTitle?: string;
  extraAmount?: number;
  extraIsRevision?: boolean;
  formatAmount?: (n: number) => string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(NAME_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lettura una tantum
      if (saved) setName(saved);
    } catch {}
  }, []);

  if (!canApproveLayout && !canApproveTexts && !revisionRoundId && !extraId) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError(t.nameError);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const action =
        mode === "layout"
          ? "approve-layout"
          : mode === "texts"
            ? "approve-texts"
            : mode === "revision"
              ? "confirm-revision"
              : mode === "accept-extra"
                ? "accept-extra"
                : "reject-extra";
      await areaPost(auth, "webpath", {
        action,
        name: name.trim(),
        extraId: extraId || undefined,
        roundId: revisionRoundId || undefined,
      });
      try {
        localStorage.setItem(NAME_KEY, name.trim());
      } catch {}
      setMode("");
      router.refresh();
    } catch {
      setError(t.actionError);
    } finally {
      setBusy(false);
    }
  }

  if (!mode) {
    return (
      <div className="mt-4 flex flex-wrap gap-3">
        {canApproveLayout && (
          <button type="button" className={buttonPrimary} onClick={() => setMode("layout")}>
            {t.approveLayout}
          </button>
        )}
        {canApproveTexts && (
          <button type="button" className={buttonPrimary} onClick={() => setMode("texts")}>
            {t.approveTexts}
          </button>
        )}
        {revisionRoundId && (
          <button type="button" className={buttonPrimary} onClick={() => setMode("revision")}>
            {t.confirmRevision}
          </button>
        )}
        {extraId && (
          <>
            <button type="button" className={buttonPrimary} onClick={() => setMode("accept-extra")}>
              {extraIsRevision && extraAmount != null && formatAmount
                ? t.acceptRevisionExtra.replace("{amount}", formatAmount(extraAmount))
                : t.acceptExtra}
            </button>
            <button type="button" className={buttonSecondary} onClick={() => setMode("reject-extra")}>
              {t.rejectExtra}
            </button>
          </>
        )}
      </div>
    );
  }

  const hint =
    mode === "layout"
      ? t.approveLayoutHint
      : mode === "texts"
        ? t.approveTextsHint
        : mode === "revision"
          ? t.confirmRevisionHint
          : mode === "accept-extra"
            ? t.acceptExtraHint
            : t.rejectExtraHint;

  return (
    <form onSubmit={submit} className="mt-4 flex max-w-xl flex-col gap-4 border border-border bg-surface p-5">
      <p className="text-sm text-muted">
        {hint}
        {extraTitle ? ` «${extraTitle}»` : ""}
        {mode === "revision" && revisionRoundN != null
          ? ` (${t.roundN.replace("{n}", String(revisionRoundN))})`
          : ""}
      </p>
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
      {error && <p className="text-sm text-rose-600">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={buttonPrimary} disabled={busy}>
          {busy ? "…" : t.confirmAction}
        </button>
        <button type="button" className={buttonSecondary} disabled={busy} onClick={() => setMode("")}>
          {t.cancelAction}
        </button>
      </div>
    </form>
  );
}
