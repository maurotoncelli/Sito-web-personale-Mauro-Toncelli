"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { AreaMessages } from "@/i18n/area/it";
import { fill, longDate, money } from "@/lib/area/format";
import {
  planRates,
  quoteStructure,
  requiredChecks,
  resolveSelection,
  type QuoteSelection,
} from "@/lib/area/quote";
import type { AreaQuoteAccept, AreaQuoteItem } from "@/lib/area/types";
import { areaPost, buttonPrimary, buttonSecondary, inputClass, type AreaAuth } from "./api";

const NAME_KEY = "mt-area-name";
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;

type CheckKey = "terms" | "privacy" | "withdrawal" | "startNow" | "clauses" | "portfolio";

/**
 * Preventivo che il cliente può accettare: sceglie le voci facoltative e le
 * alternative, vede subito totale e rate, legge i testi, mette le spunte e
 * accetta con un solo pulsante. Nessuna voce a pagamento è già spuntata.
 * I conti qui servono solo a mostrare: il server li rifà da capo.
 */
export function QuoteAccept({
  auth,
  items,
  accept,
  currency,
  validUntil,
  jobTerms,
  questionAt,
  previewNote,
  t,
}: {
  auth: AreaAuth;
  items: AreaQuoteItem[];
  accept: AreaQuoteAccept;
  currency: string;
  validUntil?: string | null;
  /** Condizioni scritte per questo preventivo. */
  jobTerms?: string;
  /** Quando il cliente ha mandato l'ultima domanda, già scritto per la pagina. */
  questionAt?: string;
  /** Avviso mostrato a Mauro quando prova il pulsante in anteprima. */
  previewNote: string;
  t: AreaMessages["quote"];
}) {
  const router = useRouter();
  const locale = auth.locale;
  const cash = (amount: number) => money(amount, currency, locale);
  const structure = useMemo(() => quoteStructure(items), [items]);

  const [selection, setSelection] = useState<QuoteSelection>({ addons: [], groups: {} });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [checks, setChecks] = useState<Partial<Record<CheckKey, boolean>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [asking, setAsking] = useState(false);
  const [question, setQuestion] = useState("");
  const [questionSent, setQuestionSent] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(NAME_KEY);
      if (saved) setName(saved);
    } catch {}
  }, []);

  const resolved = resolveSelection(items, selection);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Rome" }).format(new Date());
  const rates = resolved.ok ? planRates(accept.plan, items, resolved.indexes, today) : [];
  const first = rates[0]?.due === "acceptance" ? rates[0] : null;
  const required = requiredChecks(accept);

  const dueText = (rate: (typeof rates)[number]) =>
    rate.due === "delivery"
      ? t.dueDelivery
      : rate.due === "start"
        ? t.dueStart
      : rate.due === "acceptance"
        ? rate.days
          ? fill(t.dueAcceptance, { days: rate.days })
          : t.dueAcceptanceNow
        : fill(t.dueDate, { date: longDate(rate.dueDate, locale) });

  function toggleAddon(index: number, on: boolean) {
    setError("");
    setSelection((s) => ({
      ...s,
      addons: on ? [...s.addons, index] : s.addons.filter((i) => i !== index),
    }));
  }

  function pick(group: string, index: number | null) {
    setError("");
    setSelection((s) => ({ ...s, groups: { ...s.groups, [group]: index } }));
  }

  function rememberName() {
    try {
      localStorage.setItem(NAME_KEY, name.trim());
    } catch {}
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    if (!resolved.ok) return setError(fill(t.errors.group, { group: resolved.missingGroup }));
    if (name.trim().length < 2) return setError(t.errors.name);
    if (!EMAIL.test(email.trim())) return setError(t.errors.email);
    if (required.some((key) => !checks[key])) return setError(t.errors.checks);
    setBusy(true);
    setError("");
    try {
      const result = await areaPost<{ preview?: boolean }>(auth, "quote", {
        action: "accept",
        version: accept.version,
        name: name.trim(),
        email: email.trim(),
        selection,
        checks,
      });
      if (result.preview) {
        setNotice(previewNote);
        setBusy(false);
        return;
      }
      rememberName();
      // Si ricarica dalla sezione dei pagamenti: lì ci sono i dati per versare.
      window.location.hash = "pagamenti";
      window.location.reload();
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "already") {
        window.location.reload();
        return;
      }
      setError(
        code === "stale" ? t.errors.stale : code === "expired" ? t.errors.expired : t.errors.generic
      );
      setBusy(false);
    }
  }

  async function sendQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setError(t.errors.name);
    setBusy(true);
    setError("");
    try {
      await areaPost(auth, "quote", { action: "question", name: name.trim(), text: question });
      rememberName();
      setAsking(false);
      setQuestion("");
      setQuestionSent(true);
      router.refresh();
    } catch {
      setError(t.errors.generic);
    } finally {
      setBusy(false);
    }
  }

  const row = (index: number, control?: React.ReactNode, tag?: string) => {
    const item = items[index];
    return (
      <>
        {control}
        <span className="min-w-0 flex-1">
          <span className="font-medium">{item.name}</span>
          {tag && (
            <span className="ms-3 text-[11px] tracking-[0.15em] uppercase text-muted">{tag}</span>
          )}
          {item.description && (
            <span className="mt-1 block whitespace-pre-line text-sm text-muted">{item.description}</span>
          )}
          {item.quantity && item.rate && item.quantity !== 1 ? (
            <span className="mt-1 block text-sm text-muted" dir="ltr">
              {item.quantity} {item.unit ?? ""} × {cash(item.rate)}
            </span>
          ) : null}
        </span>
        <span className="shrink-0 font-medium">{cash(item.subtotal)}</span>
      </>
    );
  };
  const box = "mt-1 size-5 shrink-0 accent-foreground";
  const rowClass = "flex items-start gap-4 py-4";

  const check = (key: CheckKey, text: string, optional = false) => (
    <label key={key} className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        className={box}
        checked={Boolean(checks[key])}
        onChange={(e) => {
          setChecks((c) => ({ ...c, [key]: e.target.checked }));
          setError("");
        }}
      />
      <span className="text-sm leading-relaxed">
        {text}
        {optional && <span className="text-muted"> ({t.optionalCheck})</span>}
      </span>
    </label>
  );

  const docTitle = { terms: t.docTerms, withdrawal: t.docWithdrawal, privacy: t.docPrivacy };
  const details = (key: string, title: string, text: string) => (
    <details key={key} className="group border-b border-border">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="max-h-[28rem] overflow-y-auto pb-5 pe-2 text-sm whitespace-pre-line text-muted" lang="it" dir="ltr">
        {text}
      </div>
    </details>
  );

  return (
    <div className="max-w-4xl">
      <p className="max-w-3xl text-muted">{t.intro}</p>

      <ul className="mt-6 divide-y divide-border border-y border-border">
        {items.map((item, index) => {
          const group = item.optionGroup
            ? structure.groups.find((g) => g.name === item.optionGroup)
            : undefined;
          if (group) {
            // Il gruppo di alternative si scrive una volta sola, alla prima voce.
            if (group.options[0] !== index) return null;
            return (
              <li key={`g-${group.name}`} className="py-4">
                <fieldset>
                  <legend className="text-[11px] font-medium tracking-[0.15em] uppercase text-muted">
                    {fill(t.option, { group: group.name })} · {t.chooseOne}
                  </legend>
                  {group.options.map((i) => (
                    <label key={i} className={`${rowClass} cursor-pointer`}>
                      {row(
                        i,
                        <input
                          type="radio"
                          name={`quote-group-${group.name}`}
                          className={box}
                          checked={selection.groups[group.name] === i}
                          onChange={() => pick(group.name, i)}
                        />
                      )}
                    </label>
                  ))}
                  {group.optional && (
                    <label className={`${rowClass} cursor-pointer`}>
                      <input
                        type="radio"
                        name={`quote-group-${group.name}`}
                        className={box}
                        checked={selection.groups[group.name] === null}
                        onChange={() => pick(group.name, null)}
                      />
                      <span className="font-medium">{t.noneOfThese}</span>
                    </label>
                  )}
                </fieldset>
              </li>
            );
          }
          if (item.isOptional) {
            return (
              <li key={index}>
                <label className={`${rowClass} cursor-pointer`}>
                  {row(
                    index,
                    <input
                      type="checkbox"
                      className={box}
                      checked={selection.addons.includes(index)}
                      onChange={(e) => toggleAddon(index, e.target.checked)}
                      aria-label={`${t.add}: ${item.name}`}
                    />,
                    t.optional
                  )}
                </label>
              </li>
            );
          }
          return (
            <li key={index} className={rowClass}>
              {row(index, <span aria-hidden="true" className="mt-0.5 w-5 shrink-0 text-center text-muted">✓</span>, t.included)}
            </li>
          );
        })}
      </ul>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-10 gap-y-2" aria-live="polite">
        <div>
          <p className="text-[11px] font-medium tracking-[0.15em] uppercase text-muted">{t.yourTotal}</p>
          <p className="text-3xl font-bold md:text-4xl">{resolved.ok ? cash(resolved.total) : "—"}</p>
        </div>
        <p className="text-sm text-muted">
          {accept.priceNote}
          {accept.priceNote && validUntil && " · "}
          {validUntil && fill(t.validUntil, { date: longDate(validUntil, locale) })}
        </p>
      </div>

      {rates.length > 0 && (
        <div className="mt-10">
          <h3 className="text-base">{t.planTitle}</h3>
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {rates.map((rate) => (
              <li key={rate.ref} className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 py-3">
                <span>
                  <span className="font-medium">{rate.label}</span>
                  <span className="text-sm text-muted"> · {dueText(rate)}</span>
                </span>
                <span className="font-medium">{cash(rate.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-10">
        <h3 className="text-base">{t.docsTitle}</h3>
        {locale !== "it" && <p className="mt-1 text-sm text-muted">{t.legalLanguage}</p>}
        <div className="mt-3 border-t border-border">
          {jobTerms && details("job", t.jobTerms, jobTerms)}
          {accept.documents.map((doc) =>
            details(doc.id, `${docTitle[doc.id]} · ${fill(t.docVersion, { n: doc.version })}`, doc.text)
          )}
        </div>
      </div>

      <form onSubmit={submit} className="mt-10 border border-foreground p-5 md:p-8" noValidate>
        <h3 className="text-xl">{t.acceptTitle}</h3>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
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
          <label className="flex flex-col gap-2">
            <span className="text-[13px] font-medium tracking-[0.1em] uppercase">{t.yourEmail}</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              maxLength={160}
              required
              dir="ltr"
              className={inputClass}
            />
          </label>
        </div>

        <div className="mt-6 grid gap-4">
          {check("terms", t.checkTerms)}
          {required.includes("privacy") && check("privacy", t.checkPrivacy)}
          {required.includes("withdrawal") && check("withdrawal", t.checkWithdrawal)}
          {required.includes("clauses") &&
            check("clauses", fill(t.checkClauses, { clauses: accept.businessClauses ?? "" }))}
          {required.includes("withdrawal") && check("startNow", t.checkStartNow, true)}
          {accept.askPortfolio && check("portfolio", t.checkPortfolio, true)}
        </div>

        {error && !asking && (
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
          {first ? fill(t.acceptPayCta, { amount: cash(first.amount) }) : t.acceptCta}
        </button>
        <p className="mt-4 max-w-2xl text-sm text-muted">
          {t.acceptHint}
          {first && ` ${fill(t.payAfter, { rate: first.label, amount: cash(first.amount) })}`}
        </p>
      </form>

      <div className="mt-8">
        {(questionSent || questionAt) && !asking && (
          <p className="mb-3 text-sm">
            {questionSent && !questionAt
              ? fill(t.questionSent, { date: longDate(today, locale) })
              : fill(t.questionSent, { date: questionAt ?? "" })}
          </p>
        )}
        {!asking ? (
          <button
            type="button"
            className="text-[13px] font-medium tracking-[0.1em] uppercase underline underline-offset-4"
            onClick={() => {
              setAsking(true);
              setError("");
            }}
          >
            {t.questionCta}
          </button>
        ) : (
          <form onSubmit={sendQuestion} className="flex max-w-xl flex-col gap-4 border border-border bg-surface p-5">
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
            <label className="flex flex-col gap-2">
              <span className="text-[13px] font-medium tracking-[0.1em] uppercase">{t.questionLabel}</span>
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                rows={4}
                maxLength={2000}
                required
                className={inputClass}
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button type="submit" className={buttonPrimary} disabled={busy}>
                {t.questionSend}
              </button>
              <button type="button" className={buttonSecondary} disabled={busy} onClick={() => setAsking(false)}>
                {t.cancel}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
