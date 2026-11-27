"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AreaMessages } from "@/i18n/area/it";
import { areaPost, buttonPrimary, buttonSecondary, type AreaAuth } from "./api";

type Field = { label: string; value: string; copy?: string };

/**
 * Azioni su una rata da pagare: dati per il bonifico (ogni riga si copia con
 * un tocco), «Ho fatto il bonifico» e, quando è acceso, il pagamento con carta.
 */
export function RatePay({
  auth,
  rateId,
  fields,
  cardEnabled,
  defaultOpen,
  t,
}: {
  auth: AreaAuth;
  rateId: string;
  /** Intestatario, IBAN, importo, causale… già pronti da mostrare. */
  fields: Field[];
  cardEnabled: boolean;
  defaultOpen: boolean;
  t: AreaMessages["pay"];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [busy, setBusy] = useState<"" | "transfer" | "card">("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  async function copy(field: Field) {
    try {
      await navigator.clipboard.writeText(field.copy ?? field.value);
      setCopied(field.label);
      setTimeout(() => setCopied((c) => (c === field.label ? "" : c)), 1800);
    } catch {
      // Senza permesso di copia il testo resta comunque selezionabile.
    }
  }

  async function declare() {
    setBusy("transfer");
    setError("");
    try {
      await areaPost(auth, "transfer", { rateId });
      router.refresh();
    } catch {
      setError(t.error);
    } finally {
      setBusy("");
    }
  }

  async function payByCard() {
    setBusy("card");
    setError("");
    try {
      const { url } = await areaPost<{ url: string }>(auth, "pay", { rateId });
      window.location.assign(url);
    } catch {
      setError(t.cardError);
      setBusy("");
    }
  }

  return (
    <div className="mt-5">
      <div className="flex flex-wrap gap-3">
        {fields.length > 0 && (
          <button
            type="button"
            className={open ? buttonSecondary : buttonPrimary}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {t.transferCta}
          </button>
        )}
        {cardEnabled && (
          <button
            type="button"
            className={fields.length > 0 ? buttonSecondary : buttonPrimary}
            disabled={busy !== ""}
            onClick={payByCard}
          >
            {t.cardCta}
          </button>
        )}
      </div>

      {open && fields.length > 0 && (
        <div className="mt-5 border border-border bg-surface p-5 md:p-6">
          <p className="text-sm text-muted">{t.transferIntro}</p>
          <dl className="mt-4 divide-y divide-border border-y border-border">
            {fields.map((field) => (
              <div key={field.label} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0">
                  <dt className="text-[11px] font-medium tracking-[0.15em] uppercase text-muted">
                    {field.label}
                  </dt>
                  <dd className="mt-0.5 break-words font-medium select-all" dir="ltr">
                    {field.value}
                  </dd>
                </div>
                <button
                  type="button"
                  onClick={() => copy(field)}
                  className="shrink-0 border border-border px-3 py-1.5 text-[11px] font-medium tracking-[0.15em] uppercase transition-colors hover:border-foreground"
                >
                  {copied === field.label ? t.copied : t.copy}
                </button>
              </div>
            ))}
          </dl>
          <button
            type="button"
            className={`${buttonPrimary} mt-5`}
            disabled={busy !== ""}
            onClick={declare}
          >
            {t.declareCta}
          </button>
          <p className="mt-3 text-sm text-muted">{t.declareHint}</p>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
