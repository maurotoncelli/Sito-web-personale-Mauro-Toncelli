"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AreaMessages } from "@/i18n/area/it";
import { dateTime, fill, longDate, money } from "@/lib/area/format";
import { contractRates, type PlannedRate } from "@/lib/area/quote";
import type { AreaContract, AreaContractSignedSummary } from "@/lib/area/types";
import { areaPost, buttonPrimary, buttonSecondary, inputClass, type AreaAuth } from "./api";

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;

type SignerForm = {
  fullName: string;
  email: string;
  address: string;
  taxCode: string;
  code: string;
  signaturePng: string;
};

/** Riquadro di firma a schermo: funziona con mouse, trackpad, stilo e dito. */
function SignaturePad({
  label,
  hint,
  clearLabel,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  clearLabel: string;
  value: string;
  onChange: (dataUrl: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const hasStroke = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#111111";
  }, []);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onDown(e: React.PointerEvent<HTMLCanvasElement>) {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const p = point(e);
    drawing.current = true;
    hasStroke.current = true;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 0.1, p.y + 0.1);
    ctx.stroke();
  }

  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const p = point(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  function onUp() {
    if (!drawing.current) return;
    drawing.current = false;
    const canvas = canvasRef.current;
    if (canvas && hasStroke.current) {
      onChange(canvas.toDataURL("image/png"));
    }
  }

  function clear() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasStroke.current = false;
    onChange("");
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[13px] font-medium tracking-[0.1em] uppercase">{label}</span>
        {value && (
          <button
            type="button"
            onClick={clear}
            className="text-xs tracking-[0.1em] uppercase underline underline-offset-4 text-muted hover:text-foreground"
          >
            {clearLabel}
          </button>
        )}
      </div>
      <div className="border border-border bg-white p-1">
        <canvas
          ref={canvasRef}
          width={560}
          height={150}
          className="h-32 w-full cursor-crosshair touch-none"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        />
      </div>
      <p className="text-xs text-muted">{hint}</p>
    </div>
  );
}

/** Rende il testo Markdown semplice del contratto in blocchi leggibili. */
function ContractBody({ markdown }: { markdown: string }) {
  const blocks = useMemo(() => {
    const lines = markdown.replace(/\r\n/g, "\n").split("\n");
    const out: { kind: "h2" | "h3" | "p" | "ul" | "table"; lines: string[] }[] = [];
    let i = 0;
    while (i < lines.length) {
      const raw = lines[i].trim();
      if (!raw || raw.startsWith("# ")) {
        i++;
        continue;
      }
      if (raw.startsWith("## ")) {
        out.push({ kind: "h2", lines: [raw.slice(3).trim()] });
        i++;
        continue;
      }
      if (raw.startsWith("### ")) {
        out.push({ kind: "h3", lines: [raw.slice(4).trim()] });
        i++;
        continue;
      }
      if (raw.startsWith("|")) {
        const rows: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith("|")) {
          const r = lines[i].trim();
          if (!/^\|[\s-:|]+\|$/.test(r)) rows.push(r);
          i++;
        }
        out.push({ kind: "table", lines: rows });
        continue;
      }
      if (/^[-*]\s+/.test(raw)) {
        const items: string[] = [];
        while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^[-*]\s+(\[[ xX]\]\s+)?/, ""));
          i++;
        }
        out.push({ kind: "ul", lines: items });
        continue;
      }
      const para: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !lines[i].trim().startsWith("#") &&
        !lines[i].trim().startsWith("|") &&
        !/^[-*]\s+/.test(lines[i].trim())
      ) {
        para.push(lines[i].trim());
        i++;
      }
      out.push({ kind: "p", lines: [para.join(" ")] });
    }
    return out;
  }, [markdown]);

  const inline = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, idx) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      ) : (
        <span key={idx}>{part}</span>
      )
    );
  };

  return (
    <div className="grid gap-4 text-sm leading-relaxed text-foreground/90">
      {blocks.map((b, idx) => {
        if (b.kind === "h2") {
          return (
            <h4 key={idx} className="mt-4 border-t border-border pt-4 text-sm font-semibold tracking-[0.08em] uppercase text-foreground first:mt-0 first:border-t-0 first:pt-0">
              {b.lines[0]}
            </h4>
          );
        }
        if (b.kind === "h3") {
          return (
            <h5 key={idx} className="mt-2 text-xs font-semibold tracking-[0.12em] uppercase text-muted">
              {b.lines[0]}
            </h5>
          );
        }
        if (b.kind === "ul") {
          return (
            <ul key={idx} className="grid gap-1.5 ps-5 list-disc">
              {b.lines.map((li, j) => (
                <li key={j}>{inline(li)}</li>
              ))}
            </ul>
          );
        }
        if (b.kind === "table") {
          const parsed = b.lines.map((r) =>
            r
              .split("|")
              .slice(1, -1)
              .map((c) => c.trim())
          );
          const [head, ...body] = parsed;
          return (
            <div key={idx} className="overflow-x-auto border border-border">
              <table className="w-full border-collapse text-start text-xs">
                {head && (
                  <thead className="border-b border-border bg-surface">
                    <tr>
                      {head.map((cell, ci) => (
                        <th key={ci} className="px-3 py-2 text-start font-semibold tracking-[0.08em] uppercase text-muted">
                          {inline(cell)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                )}
                <tbody className="divide-y divide-border">
                  {body.map((row, ri) => (
                    <tr key={ri}>
                      {row.map((cell, ci) => (
                        <td key={ci} className="px-3 py-2 align-top">
                          {inline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return <p key={idx}>{inline(b.lines[0])}</p>;
      })}
    </div>
  );
}

export function ContractSection({
  auth,
  contract,
  signed,
  pdfUntil,
  pdfDays,
  privacyHref,
  privacyLabel,
  planLabels,
  currency,
  hasRates,
  previewNote,
  t,
}: {
  auth: AreaAuth;
  contract: AreaContract;
  signed: AreaContractSignedSummary | null;
  /** Ultimo giorno in cui il PDF firmato si scarica da qui, già scritto per esteso; null = non più. */
  pdfUntil: string | null;
  /** Giorni in cui i dati completi della firma restano sul sito (per la nota sotto il modulo). */
  pdfDays: number;
  privacyHref: string;
  privacyLabel: string;
  /** Parole già usate per le rate del preventivo: titolo, «alla consegna», «entro il {date}». */
  planLabels: { title: string; onDelivery: string; byDate: string };
  currency: string;
  hasRates: boolean;
  previewNote: string;
  t: AreaMessages["contract"];
}) {
  const locale = auth.locale;
  const cash = (amount: number) => money(amount, currency, locale);
  const dueText = (rate: PlannedRate) =>
    rate.due === "delivery"
      ? planLabels.onDelivery
      : rate.due === "acceptance"
        ? rate.days
          ? fill(t.dueSignature, { days: rate.days })
          : t.dueSignatureNow
        : fill(planLabels.byDate, { date: longDate(rate.dueDate, locale) });
  const pdfHref = `/api/area/c/${auth.token}/contract-pdf?locale=${encodeURIComponent(locale)}${
    auth.preview ? `&anteprima=${encodeURIComponent(auth.preview)}` : ""
  }`;

  const [textOpen, setTextOpen] = useState(!signed);
  const [choiceId, setChoiceId] = useState("");
  const [channels, setChannels] = useState<string[]>([]);
  const [conditions, setConditions] = useState<Record<string, string | boolean>>({});
  const [signers, setSigners] = useState<SignerForm[]>(() =>
    Array.from({ length: contract.signersCount }, (_, i) => ({
      fullName: contract.signerHints?.[i]?.firstName ?? "",
      email: contract.signerHints?.[i]?.email ?? "",
      address: "",
      taxCode: "",
      code: "",
      signaturePng: "",
    }))
  );
  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [specificClausesApproved, setSpecificClausesApproved] = useState(false);

  const [otpSentTo, setOtpSentTo] = useState<string[]>([]);
  const [devCodes, setDevCodes] = useState<Record<string, string> | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Rate che nascono con la firma, per la proposta scelta in questo momento.
  const hasChoices = Boolean(contract.choices && contract.choices.length > 0);
  const hasPlan = Boolean(contract.plan && contract.plan.length > 0);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());
  const planRates =
    hasPlan && (!hasChoices || choiceId) ? contractRates(contract.plan, hasChoices ? choiceId : "", today) : [];

  function updateSigner(index: number, patch: Partial<SignerForm>) {
    setError("");
    setSigners((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function toggleChannel(id: string) {
    setChannels((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleCondition(id: string, kind: "toggle" | "text") {
    setConditions((prev) => {
      const next = { ...prev };
      if (next[id] !== undefined && next[id] !== false) {
        delete next[id];
      } else {
        next[id] = kind === "toggle" ? true : "";
      }
      return next;
    });
  }

  const distinctEmails = useMemo(() => {
    const out: { email: string; signerIndexes: number[] }[] = [];
    signers.forEach((s, i) => {
      const e = s.email.trim().toLowerCase();
      if (!e) return;
      const existing = out.find((x) => x.email === e);
      if (existing) existing.signerIndexes.push(i);
      else out.push({ email: e, signerIndexes: [i] });
    });
    return out;
  }, [signers]);

  async function requestOtp() {
    setError("");
    setNotice("");
    const emails = signers.map((s) => s.email.trim().toLowerCase());
    if (emails.some((e) => !EMAIL.test(e))) {
      return setError(t.errors.email);
    }
    setSendingOtp(true);
    try {
      const res = await areaPost<{ preview?: boolean; emails?: string[]; devCodes?: Record<string, string> }>(
        auth,
        "contract",
        {
          action: "send_code",
          version: contract.version,
          emails,
        }
      );
      if (res.preview) {
        setNotice(previewNote);
        return;
      }
      setOtpSentTo(res.emails ?? [...new Set(emails)]);
      setDevCodes(res.devCodes ?? null);
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "mail-unavailable") setError(t.errors.mailUnavailable);
      else if (code === "stale") setError(t.errors.stale);
      else if (code === "already") window.location.reload();
      else setError(t.errors.generic);
    } finally {
      setSendingOtp(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (contract.choices && contract.choices.length > 0 && !choiceId) {
      return setError(t.errors.choice);
    }
    for (const s of signers) {
      if (s.fullName.trim().length < 2) return setError(t.errors.name);
      if (!EMAIL.test(s.email.trim())) return setError(t.errors.email);
      if (s.address.trim().length < 4) return setError(t.errors.address);
      if (s.taxCode.trim().length < 5) return setError(t.errors.taxCode);
      if (!s.signaturePng) return setError(t.errors.signature);
    }
    if (!declarationAccepted || (contract.specificClauses && !specificClausesApproved)) {
      return setError(t.errors.checks);
    }
    if (!auth.preview) {
      for (const group of distinctEmails) {
        const idx = group.signerIndexes[0];
        if (!/^\d{6}$/.test(signers[idx].code.trim())) {
          return setError(t.errors.code);
        }
      }
    }

    setBusy(true);
    try {
      // Se i due firmatari hanno la stessa email, copiamo il codice sul secondo.
      const normalizedSigners = signers.map((s) => {
        const same = distinctEmails.find((g) => g.email === s.email.trim().toLowerCase());
        const primaryCode = same ? signers[same.signerIndexes[0]].code.trim() : s.code.trim();
        return {
          fullName: s.fullName.trim(),
          email: s.email.trim().toLowerCase(),
          address: s.address.trim(),
          taxCode: s.taxCode.trim().toUpperCase(),
          code: s.code.trim() || primaryCode,
          signaturePng: s.signaturePng,
        };
      });

      const res = await areaPost<{ preview?: boolean; linkToPayment?: boolean }>(auth, "contract", {
        action: "sign",
        version: contract.version,
        choiceId: choiceId || undefined,
        portfolio: { channels, conditions },
        signers: normalizedSigners,
        declarationAccepted,
        specificClausesApproved: Boolean(contract.specificClauses && specificClausesApproved),
      });

      if (res.preview) {
        setNotice(previewNote);
        setBusy(false);
        return;
      }

      if (res.linkToPayment) {
        window.location.assign("#pagamenti");
      } else {
        window.location.assign("#contratto");
      }
      window.location.reload();
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "already") {
        window.location.reload();
        return;
      }
      if (code === "bad-code") setError(t.errors.code);
      else if (code === "stale") setError(t.errors.stale);
      else if (code === "bad-choice") setError(t.errors.choice);
      else if (code === "bad-signature") setError(t.errors.signature);
      else if (code === "checks") setError(t.errors.checks);
      else setError(t.errors.generic);
      setBusy(false);
    }
  }

  // ── Stato già firmato ──────────────────────────────────────────────────────
  if (signed) {
    const names = signed.signers.map((s) => s.fullName).join(" & ");
    const channelMap = new Map((contract.portfolio?.channels ?? []).map((c) => [c.id, c.label]));
    const chosenLabels = (signed.portfolio?.channels ?? []).map((id) => channelMap.get(id) ?? id);

    return (
      <div className="max-w-4xl">
        <div className="border border-emerald-600/40 bg-emerald-500/10 p-5 md:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-block border border-emerald-600/40 px-2.5 py-1 text-[11px] font-medium tracking-[0.15em] uppercase text-emerald-700 dark:text-emerald-400">
                {t.signedBadge}
              </span>
              <p className="mt-3 text-lg font-medium">
                {fill(t.signedBy, { names, date: dateTime(signed.at, locale) })}
              </p>
              {signed.pending && <p className="mt-1 text-sm text-muted">{t.signedPending}</p>}
              <p className="mt-2 max-w-xl text-sm text-muted">
                {pdfUntil ? fill(t.pdfUntilNote, { date: pdfUntil }) : t.pdfExpiredNote}
              </p>
            </div>
            {pdfUntil && (
              <a href={pdfHref} className={buttonPrimary}>
                {t.downloadSigned}
              </a>
            )}
          </div>
          {contract.linkToPayment && hasRates && (
            <div className="mt-5 border-t border-emerald-600/25 pt-5">
              <p className="text-sm">{contract.paymentNote || t.paymentHint}</p>
              <a href="#pagamenti" className={`${buttonSecondary} mt-4 inline-block`}>
                {t.goToPayment}
              </a>
            </div>
          )}
        </div>

        <div className="mt-8 grid gap-6 border border-border p-5 md:p-7">
          <h3 className="text-base">{t.summaryTitle}</h3>
          {signed.choiceLabel && (
            <div>
              <p className="text-[11px] font-medium tracking-[0.15em] uppercase text-muted">{t.chosenProposal}</p>
              <p className="mt-1 font-medium">
                {signed.choiceLabel}
                {typeof signed.choicePrice === "number" ? ` — ${cash(signed.choicePrice)}` : ""}
              </p>
            </div>
          )}
          <div>
            <p className="text-[11px] font-medium tracking-[0.15em] uppercase text-muted">{t.summarySigners}</p>
            <ul className="mt-2 grid gap-2 text-sm">
              {signed.signers.map((s, idx) => (
                <li key={idx}>
                  <span className="font-medium">{s.fullName}</span>
                  {s.role && <span className="text-muted"> · {s.role}</span>}
                </li>
              ))}
            </ul>
          </div>
          {contract.portfolio?.enabled && (
            <div>
              <p className="text-[11px] font-medium tracking-[0.15em] uppercase text-muted">{t.summaryPortfolio}</p>
              {chosenLabels.length > 0 ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {chosenLabels.map((lbl) => (
                    <span key={lbl} className="border border-foreground px-3 py-1 text-xs font-medium">
                      ✓ {lbl}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-sm text-muted">{t.portfolioNone}</p>
              )}
            </div>
          )}
          <p className="text-xs text-muted">
            {t.hashLabel}:{" "}
            <span className="break-all font-mono" dir="ltr">
              {signed.recordHash}
            </span>
          </p>
        </div>

        <div className="mt-8 border-y border-border py-4">
          <button
            type="button"
            className="py-2.5 text-[13px] font-medium tracking-[0.1em] uppercase underline underline-offset-4"
            onClick={() => setTextOpen((o) => !o)}
          >
            {textOpen ? t.hideText : t.showAllText}
          </button>
          {textOpen && (
            <div className="mt-6">
              <ContractBody markdown={contract.bodyMarkdown} />
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── Stato da compilare e firmare ───────────────────────────────────────────
  return (
    <div className="max-w-4xl">
      {/* Barra superiore con titolo e scarica bozza PDF */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <div>
          <span className="inline-block border border-foreground px-2.5 py-1 text-[11px] font-medium tracking-[0.15em] uppercase">
            {t.draftBadge}
          </span>
          <h3 className="mt-3 text-xl font-medium md:text-2xl">{contract.title}</h3>
          {contract.subtitle && <p className="mt-1 text-sm text-muted">{contract.subtitle}</p>}
        </div>
        <a href={pdfHref} className={buttonSecondary}>
          {t.downloadDraft}
        </a>
      </div>

      {/* Dati fornitore + testo completo del contratto */}
      <div className="mt-8 border border-border p-5 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="text-[11px] font-medium tracking-[0.15em] uppercase text-muted">{t.providerTitle}</p>
            <p className="mt-1 text-sm">{contract.providerLines.join(" · ")}</p>
          </div>
          <button
            type="button"
            className="py-2.5 text-[13px] font-medium tracking-[0.1em] uppercase underline underline-offset-4"
            onClick={() => setTextOpen((o) => !o)}
          >
            {textOpen ? t.hideText : t.showAllText}
          </button>
        </div>
        {textOpen && (
          <div className="mt-6">
            <ContractBody markdown={contract.bodyMarkdown} />
          </div>
        )}
      </div>

      {/* Modulo interattivo compilabile */}
      <form onSubmit={submit} className="mt-10 grid gap-10" noValidate>
        {/* 1. Scelta della proposta (pulsanti grandi selezionabili) */}
        {contract.choices && contract.choices.length > 0 && (
          <fieldset className="border border-border p-5 md:p-7">
            <legend className="px-2 text-[11px] font-medium tracking-[0.15em] uppercase text-muted">
              {contract.choiceTitle || t.proposalTitle}
            </legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {contract.choices.map((ch) => {
                const active = choiceId === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setChoiceId(ch.id);
                      setError("");
                    }}
                    className={`flex flex-col items-start gap-2 border p-4 text-start transition-colors ${
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-background hover:border-foreground"
                    }`}
                  >
                    <span className="flex w-full items-baseline justify-between gap-3">
                      <span className="font-medium">{ch.label}</span>
                      {typeof ch.price === "number" && (
                        <span className="shrink-0 text-sm font-semibold">{cash(ch.price)}</span>
                      )}
                    </span>
                    {ch.description && (
                      <span
                        className={`text-xs leading-relaxed whitespace-pre-line ${
                          active ? "text-background/80" : "text-muted"
                        }`}
                      >
                        {ch.description}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {/* 1b. Rate che nascono con la firma, per la proposta scelta */}
        {hasPlan && (
          <fieldset className="border border-border p-5 md:p-7">
            <legend className="px-2 text-[11px] font-medium tracking-[0.15em] uppercase text-muted">
              {planLabels.title}
            </legend>
            {planRates.length > 0 ? (
              <ul className="mt-1 divide-y divide-border">
                {planRates.map((rate) => (
                  <li key={rate.ref} className="flex items-baseline justify-between gap-x-6 py-3">
                    <span className="min-w-0">
                      <span className="font-medium">{rate.label}</span>
                      <span className="text-sm text-muted"> · {dueText(rate)}</span>
                    </span>
                    <span className="shrink-0 font-medium">{cash(rate.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-muted">{t.planPick}</p>
            )}
          </fieldset>
        )}

        {/* 2. Pulsanti pubblicazione immagini e social */}
        {contract.portfolio?.enabled && (
          <fieldset className="border border-border p-5 md:p-7">
            <legend className="px-2 text-[11px] font-medium tracking-[0.15em] uppercase text-muted">
              {t.portfolioTitle}
            </legend>
            <p className="mt-1 text-sm text-muted">{contract.portfolio.intro || t.portfolioHint}</p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {contract.portfolio.channels.map((ch) => {
                const active = channels.includes(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleChannel(ch.id)}
                    className={`flex items-center justify-between gap-3 border px-4 py-3 text-start text-sm transition-colors ${
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-background hover:border-foreground"
                    }`}
                  >
                    <span className="font-medium">{ch.label}</span>
                    <span
                      className={`shrink-0 text-[11px] font-medium tracking-[0.12em] uppercase ${
                        active ? "text-background" : "text-muted"
                      }`}
                    >
                      {active ? `✓ ${t.portfolioYes}` : t.portfolioNo}
                    </span>
                  </button>
                );
              })}
            </div>

            {contract.portfolio.conditions.length > 0 && (
              <div className="mt-6 border-t border-border pt-5">
                <p className="text-xs font-medium tracking-[0.12em] uppercase text-muted">{t.conditionsTitle}</p>
                <div className="mt-3 grid gap-3">
                  {contract.portfolio.conditions.map((cond) => {
                    const active = conditions[cond.id] !== undefined && conditions[cond.id] !== false;
                    return (
                      <div key={cond.id} className="grid gap-2">
                        <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
                          <input
                            type="checkbox"
                            className="size-5 shrink-0 accent-foreground"
                            checked={active}
                            onChange={() => toggleCondition(cond.id, cond.kind)}
                          />
                          <span>{cond.label}</span>
                        </label>
                        {active && cond.kind === "text" && (
                          <input
                            type="text"
                            value={typeof conditions[cond.id] === "string" ? String(conditions[cond.id]) : ""}
                            onChange={(e) =>
                              setConditions((prev) => ({ ...prev, [cond.id]: e.target.value }))
                            }
                            placeholder={cond.placeholder || ""}
                            maxLength={240}
                            className={`${inputClass} ms-7 max-w-md py-2 text-sm`}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </fieldset>
        )}

        {/* 3. Dati dei firmatari + firma a schermo */}
        <p className="max-w-2xl text-sm text-muted">
          {fill(t.dataNote, { days: String(pdfDays) })}{" "}
          <a href={privacyHref} className="underline underline-offset-4 hover:text-foreground">
            {privacyLabel}
          </a>
        </p>
        <div className="grid gap-6">
          {signers.map((s, idx) => (
            <div key={idx} className="border border-border p-5 md:p-7">
              <p className="text-[11px] font-medium tracking-[0.15em] uppercase text-muted">
                {contract.signerRoles[idx] || `${t.signersTitle} ${idx + 1}`}
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-2">
                  <span className="text-[12px] font-medium tracking-[0.1em] uppercase">{t.fullName}</span>
                  <input
                    type="text"
                    value={s.fullName}
                    onChange={(e) => updateSigner(idx, { fullName: e.target.value })}
                    maxLength={120}
                    required
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-2">
                  <span className="text-[12px] font-medium tracking-[0.1em] uppercase">{t.email}</span>
                  <input
                    type="email"
                    value={s.email}
                    onChange={(e) => updateSigner(idx, { email: e.target.value })}
                    maxLength={160}
                    dir="ltr"
                    required
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-2">
                  <span className="text-[12px] font-medium tracking-[0.1em] uppercase">{t.address}</span>
                  <input
                    type="text"
                    value={s.address}
                    onChange={(e) => updateSigner(idx, { address: e.target.value })}
                    maxLength={240}
                    required
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-2">
                  <span className="text-[12px] font-medium tracking-[0.1em] uppercase">{t.taxCode}</span>
                  <input
                    type="text"
                    value={s.taxCode}
                    onChange={(e) => updateSigner(idx, { taxCode: e.target.value })}
                    maxLength={60}
                    dir="ltr"
                    required
                    className={inputClass}
                  />
                </label>
              </div>
              <div className="mt-5">
                <SignaturePad
                  label={t.signatureLabel}
                  hint={t.signatureHint}
                  clearLabel={t.clearSignature}
                  value={s.signaturePng}
                  onChange={(png) => updateSigner(idx, { signaturePng: png })}
                />
              </div>
            </div>
          ))}
        </div>

        {/* 4. Dichiarazione di firma elettronica + Approvazione specifica + OTP */}
        <div className="border border-foreground p-5 md:p-8">
          <h3 className="text-xl">{t.declarationTitle}</h3>

          <div className="mt-5 grid gap-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0 accent-foreground"
                checked={declarationAccepted}
                onChange={(e) => {
                  setDeclarationAccepted(e.target.checked);
                  setError("");
                }}
              />
              <span className="text-sm leading-relaxed">{t.declarationCheck}</span>
            </label>

            {contract.specificClauses && (
              <div className="border-t border-border pt-4">
                <p className="text-[11px] font-medium tracking-[0.15em] uppercase text-muted">
                  {t.specificClausesTitle}
                </p>
                <label className="mt-2 flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 size-5 shrink-0 accent-foreground"
                    checked={specificClausesApproved}
                    onChange={(e) => {
                      setSpecificClausesApproved(e.target.checked);
                      setError("");
                    }}
                  />
                  <span className="text-sm leading-relaxed">
                    {fill(t.specificClausesCheck, { clauses: contract.specificClauses })}
                  </span>
                </label>
              </div>
            )}
          </div>

          {/* Verifica codice OTP via email */}
          <div className="mt-7 border-t border-border pt-6">
            <p className="text-[11px] font-medium tracking-[0.15em] uppercase text-muted">{t.otpTitle}</p>
            <p className="mt-2 max-w-2xl text-sm text-muted">{t.otpIntro}</p>

            <div className="mt-4 flex flex-wrap items-center gap-4">
              <button
                type="button"
                className={buttonSecondary}
                disabled={sendingOtp || busy}
                onClick={requestOtp}
              >
                {otpSentTo.length > 0 ? t.otpResendCta : t.otpSendCta}
              </button>
            </div>

            {otpSentTo.length > 0 && (
              <p role="status" className="mt-4 border border-emerald-600/40 bg-emerald-500/10 px-4 py-3 text-sm">
                {fill(t.otpSentNotice, { emails: otpSentTo.join(", ") })}
              </p>
            )}
            {devCodes && (
              <p className="mt-3 border border-amber-600/40 bg-amber-500/10 px-4 py-2 text-xs font-mono">
                {fill(t.otpDevNotice, {
                  codes: Object.entries(devCodes)
                    .map(([em, c]) => `${em}: ${c}`)
                    .join(" · "),
                })}
              </p>
            )}

            {distinctEmails.length > 0 && (otpSentTo.length > 0 || Boolean(devCodes)) && (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {distinctEmails.map((group) => {
                  const idx = group.signerIndexes[0];
                  return (
                    <label key={group.email} className="flex flex-col gap-2">
                      <span className="text-[12px] font-medium tracking-[0.1em] uppercase">
                        {fill(t.otpCodeLabel, { email: group.email })}
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder={t.otpCodePlaceholder}
                        value={signers[idx].code}
                        onChange={(e) => {
                          const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                          for (const si of group.signerIndexes) updateSigner(si, { code: v });
                        }}
                        dir="ltr"
                        className={`${inputClass} max-w-[14rem] font-mono tracking-[0.25em]`}
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="mt-5 text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="mt-5 border border-amber-600/40 bg-amber-500/10 px-4 py-3 text-sm">
              {notice}
            </p>
          )}

          <button type="submit" className={`${buttonPrimary} mt-6 w-full sm:w-auto`} disabled={busy}>
            {busy ? t.signing : t.signCta}
          </button>
          {contract.linkToPayment && hasRates && (
            <p className="mt-4 max-w-2xl text-sm text-muted">{contract.paymentNote || t.paymentHint}</p>
          )}
        </div>
      </form>
    </div>
  );
}
