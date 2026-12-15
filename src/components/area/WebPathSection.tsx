import type { AreaWebPath } from "@/lib/area/types";
import type { AreaMessages } from "@/i18n/area";
import { dateTime, fill, longDate, money } from "@/lib/area/format";
import { NoteActions } from "./NoteActions";
import { WebPathActions } from "./WebPathActions";
import type { AreaAuth } from "./api";

/**
 * Percorso progetto siti web: tappe con indicatori verdi, materiali,
 * funzionalità, revisioni (riepilogo + conferma), extra e avvisi.
 * Le approvazioni passano solo da questa Area Clienti.
 */
export function WebPathSection({
  path,
  t,
  locale,
  currency,
  auth,
}: {
  path: AreaWebPath;
  t: AreaMessages;
  locale: string;
  currency: string;
  auth: AreaAuth;
}) {
  const w = t.webPath;
  const phaseLabels = t.phase.steps as Record<string, string>;
  const statusLabel = (status: string) =>
    (w.status as Record<string, string>)[status] ?? status;
  const cash = (n: number) => money(n, currency, locale);
  const left = Math.max(0, path.revisions.included - path.revisions.used);
  const rounds = path.revisions.rounds ?? [];
  const doneStatus = (status: string) => status === "done" || status === "received";

  return (
    <section id="percorso" className="mt-12 md:mt-16 scroll-mt-24">
      <p className="eyebrow">{w.title}</p>

      <p className="mt-3 max-w-3xl text-sm text-muted">{w.portalOnly}</p>
      {(() => {
        const canIncluded = left > 0 && !path.revisions.textsApprovedAt;
        const showExtra = !canIncluded || Boolean(path.revisions.textsApprovedAt);
        const extraCta = fill(w.requestExtraCta, { amount: cash(path.revisions.extraFrom) });
        return (
          <div className="mt-2 space-y-1">
            {canIncluded && (
              <NoteActions
                auth={auth}
                webRequest
                requestKind="included"
                requestCta={w.requestIncludedCta}
                requestHint={w.requestIncludedHint}
                t={{ ...t.notes, commentCta: w.requestIncludedCta, commentLabel: w.requestLabel }}
              />
            )}
            {showExtra && (
              <NoteActions
                auth={auth}
                webRequest
                requestKind="extra"
                requestCta={extraCta}
                requestHint={w.requestExtraHint}
                t={{ ...t.notes, commentCta: extraCta, commentLabel: w.requestLabel }}
              />
            )}
            <NoteActions
              auth={auth}
              webRequest
              requestKind="issue"
              requestCta={w.requestIssueCta}
              requestHint={w.requestIssueHint}
              t={{ ...t.notes, commentCta: w.requestIssueCta, commentLabel: w.requestLabel }}
            />
            <NoteActions
              auth={auth}
              webRequest
              requestKind="general"
              requestCta={w.requestCta}
              requestHint={w.requestGeneralHint}
              t={{ ...t.notes, commentCta: w.requestCta, commentLabel: w.requestLabel }}
            />
          </div>
        );
      })()}
      <p role="status" className="mt-2 text-sm text-muted empty:hidden">
        {path.lastRequestAt && fill(w.requestSent, { date: dateTime(path.lastRequestAt, locale) })}
      </p>

      {path.steps.length > 0 && (
        <ol
          className={
            path.steps.length > 6
              ? "mt-6 grid gap-2 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
              : "mt-6 grid gap-2 sm:grid-flow-col sm:auto-cols-fr"
          }
          aria-label={w.title}
        >
          {path.steps.map((step, i) => {
            const done = doneStatus(step.status);
            const now = path.current === step.id || i === path.currentIndex;
            const label = phaseLabels[step.id] ?? step.id;
            return (
              <li
                key={`${step.id}-${i}`}
                aria-current={now && !done ? "step" : undefined}
                className={`border-t-2 pt-3 text-[13px] font-medium tracking-[0.1em] uppercase ${
                  done
                    ? "border-emerald-600 text-emerald-700 dark:text-emerald-400"
                    : now
                      ? "border-foreground text-foreground"
                      : "border-border text-muted/60"
                }`}
              >
                {done ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true">✓</span>
                    <span>{w.confirmed}</span>
                  </span>
                ) : (
                  <span>{statusLabel(step.status)}</span>
                )}
                <span className="mt-1 block normal-case tracking-normal text-[14px] font-medium text-inherit">
                  {label}
                </span>
                {done && step.at && (
                  <span className="mt-0.5 block text-[11px] font-normal normal-case tracking-normal opacity-80">
                    {longDate(step.at, locale)}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {(path.banners.materialsDelay || path.banners.textsLocked) && (
        <div className="mt-6 space-y-3">
          {path.banners.materialsDelay && (
            <p className="border border-border bg-surface px-4 py-3 text-sm text-muted">
              {w.materialsDelay}
            </p>
          )}
          {path.banners.textsLocked && (
            <p className="border border-border bg-surface px-4 py-3 text-sm text-muted">
              {fill(w.textsLocked, { amount: cash(path.revisions.extraFrom) })}
            </p>
          )}
        </div>
      )}

      <p className="mt-6 text-sm text-muted">
        {fill(w.revisions, {
          used: String(path.revisions.used),
          included: String(path.revisions.included),
        })}
        {" · "}
        {left > 0
          ? fill(w.revisionsLeft, { n: String(left) })
          : w.revisionsNone}
        {path.revisions.textsApprovedAt && (
          <>
            {" · "}
            {fill(w.extraFrom, { amount: cash(path.revisions.extraFrom) })}
          </>
        )}
      </p>

      {(path.revisions.layoutUrl || path.revisions.layoutApprovedAt) && (
        <div className="mt-4">
          {path.revisions.layoutApprovedAt ? (
            <div className="border border-emerald-600/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
              <p className="font-medium">
                ✓{" "}
                {fill(w.layoutApproved, {
                  date: longDate(path.revisions.layoutApprovedAt, locale),
                })}
              </p>
              {path.revisions.layoutUrl && (
                <p className="mt-1">
                  <a
                    href={path.revisions.layoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4"
                  >
                    {w.openPreview}
                  </a>
                </p>
              )}
            </div>
          ) : (
            path.revisions.layoutUrl && (
              <p className="text-sm">
                <a
                  href={path.revisions.layoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4"
                >
                  {w.openPreview}
                </a>
              </p>
            )
          )}
          <WebPathActions
            auth={auth}
            t={w}
            canApproveLayout={!path.revisions.layoutApprovedAt && Boolean(path.revisions.layoutUrl)}
          />
        </div>
      )}
      {(path.revisions.textsApprovedAt
        || path.revisions.layoutApprovedAt
        || path.current === "texts"
        || path.steps.some((s) => s.id === "texts" && (s.status === "doing" || s.status === "waiting_client"))) && (
        <div className="mt-4">
          {path.revisions.textsApprovedAt ? (
            <div className="border border-emerald-600/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
              <p className="font-medium">
                ✓{" "}
                {fill(w.textsApproved, {
                  date: longDate(path.revisions.textsApprovedAt, locale),
                })}
              </p>
            </div>
          ) : (
            <WebPathActions auth={auth} t={w} canApproveTexts />
          )}
        </div>
      )}

      {rounds.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg tracking-[0.05em]">{w.roundsTitle}</h2>
          <ul className="mt-4 grid gap-4">
            {rounds.map((r) => {
              const confirmed = r.status === "confirmed";
              return (
                <li
                  key={r.id}
                  className={
                    confirmed
                      ? "border border-emerald-600/40 bg-emerald-500/10 p-5 md:p-6"
                      : "border border-border bg-surface p-5 md:p-6"
                  }
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h3 className="font-medium">
                      {fill(w.roundN, { n: String(r.n) })}
                    </h3>
                    <span
                      role="status"
                      className={`text-sm ${
                        confirmed
                          ? "font-medium text-emerald-700 dark:text-emerald-400"
                          : "text-muted"
                      }`}
                    >
                      {confirmed ? `✓ ${w.confirmed}` : statusLabel(r.status === "proposed" ? "waiting_client" : r.status)}
                    </span>
                  </div>
                  <p className="mt-3 max-w-3xl whitespace-pre-line text-sm">{r.summary}</p>
                  {confirmed ? (
                    <p className="mt-4 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                      {fill(w.roundConfirmed, {
                        name: r.confirmedBy || "",
                        date: longDate(r.confirmedAt, locale),
                      })}
                    </p>
                  ) : r.status === "proposed" && (
                    <WebPathActions
                      auth={auth}
                      t={w}
                      revisionRoundId={r.id}
                      revisionRoundN={r.n}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {path.materials.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg tracking-[0.05em]">{w.materialsTitle}</h2>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {path.materials.map((m) => {
              const done = doneStatus(m.status);
              return (
                <li
                  key={m.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3"
                >
                  <span className="min-w-0 font-medium">{m.label}</span>
                  <span
                    className={`shrink-0 text-sm ${
                      done ? "font-medium text-emerald-700 dark:text-emerald-400" : "text-muted"
                    }`}
                  >
                    {done ? `✓ ${w.confirmed}` : statusLabel(m.status)}
                    {m.due && !done && (
                      <> · {fill(w.dueOn, { date: longDate(m.due, locale) })}</>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {path.features.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg tracking-[0.05em]">{w.featuresTitle}</h2>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {path.features.map((f) => {
              const done = doneStatus(f.status);
              return (
                <li
                  key={f.id}
                  className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3"
                >
                  <span className="min-w-0">
                    <span className="font-medium">{f.label}</span>
                    <span className="mt-0.5 block text-xs tracking-[0.15em] text-muted uppercase">
                      {f.owner === "client" ? w.ownerYou : w.ownerMauro}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-sm ${
                      done ? "font-medium text-emerald-700 dark:text-emerald-400" : "text-muted"
                    }`}
                  >
                    {done ? `✓ ${w.confirmed}` : statusLabel(f.status)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {path.extras.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg tracking-[0.05em]">{w.extrasTitle}</h2>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {path.extras.map((e) => {
              const ok = e.status === "accepted" || e.status === "done";
              return (
                <li key={e.id} className="border-b border-border py-3 last:border-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <span className="min-w-0 font-medium">
                      {e.kind === "revision" ? `${w.revisionExtraBadge} · ` : ""}
                      {e.title}
                    </span>
                    <span
                      className={`shrink-0 text-sm ${
                        ok ? "font-medium text-emerald-700 dark:text-emerald-400" : "text-muted"
                      }`}
                    >
                      {cash(e.amount)} · {ok ? `✓ ${statusLabel(e.status)}` : statusLabel(e.status)}
                    </span>
                  </div>
                  {e.status === "proposed" && (
                    <WebPathActions
                      auth={auth}
                      t={w}
                      extraId={e.id}
                      extraTitle={e.title}
                      extraAmount={e.amount}
                      extraIsRevision={e.kind === "revision"}
                      formatAmount={cash}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
