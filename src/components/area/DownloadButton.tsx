"use client";

import { useState } from "react";
import { startDownload, type AreaAuth } from "./api";

/**
 * Un pulsante di download. Il permesso si chiede al sito al momento del
 * tocco: se il file non è (più) scaricabile, non parte niente.
 */
export function DownloadButton({
  auth,
  request,
  label,
  hint,
  busyLabel,
  errorLabel,
  variant = "primary",
}: {
  auth: AreaAuth;
  /** Cosa scaricare: vedi /api/area/c/[token]/download. */
  request: Record<string, unknown>;
  label: string;
  hint?: string;
  busyLabel: string;
  errorLabel: string;
  variant?: "primary" | "secondary" | "light";
}) {
  const [state, setState] = useState<"" | "busy" | "error">("");

  async function go() {
    setState("busy");
    try {
      await startDownload(auth, request);
      setState("");
    } catch {
      setState("error");
    }
  }

  const look =
    variant === "primary"
      ? "border-foreground bg-foreground text-background hover:bg-transparent hover:text-foreground"
      : variant === "secondary"
        ? "border-foreground hover:bg-foreground hover:text-background"
        : "border-white/60 text-white hover:bg-white hover:text-black";

  return (
    <button
      type="button"
      onClick={go}
      disabled={state === "busy"}
      className={`flex flex-col items-start border px-5 py-3 text-start transition-colors disabled:cursor-wait disabled:opacity-60 ${look}`}
    >
      <span className="text-[13px] font-medium tracking-[0.15em] uppercase">
        {state === "busy" ? busyLabel : label}
      </span>
      {(hint || state === "error") && (
        <span role={state === "error" ? "alert" : undefined} className="mt-0.5 text-xs opacity-75">
          {state === "error" ? errorLabel : hint}
        </span>
      )}
    </button>
  );
}
