import type { AreaWebPath } from "@/lib/area/types";
import type { AreaMessages } from "@/i18n/area";
import { fill, longDate, money } from "@/lib/area/format";

/**
 * Percorso progetto siti web: materiali, funzionalità, revisioni, extra
 * e avvisi su ritardi / testi chiusi. I testi vengono da i18n/area.
 */
export function WebPathSection({
  path,
  t,
  locale,
  currency,
}: {
  path: AreaWebPath;
  t: AreaMessages;
  locale: string;
  currency: string;
}) {
  const w = t.webPath;
  const statusLabel = (status: string) =>
    (w.status as Record<string, string>)[status] ?? status;
  const cash = (n: number) => money(n, currency, locale);
  const left = Math.max(0, path.revisions.included - path.revisions.used);

  return (
    <section id="percorso" className="mt-12 md:mt-16 scroll-mt-24">
      <p className="eyebrow">{w.title}</p>

      {(path.banners.materialsDelay || path.banners.textsLocked) && (
        <div className="mt-4 space-y-3">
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

      {path.revisions.layoutApprovedAt && (
        <p className="mt-2 text-sm">
          {fill(w.layoutApproved, {
            date: longDate(path.revisions.layoutApprovedAt, locale),
          })}
          {path.revisions.layoutUrl && (
            <>
              {" · "}
              <a
                href={path.revisions.layoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                {w.openPreview}
              </a>
            </>
          )}
        </p>
      )}
      {path.revisions.textsApprovedAt && (
        <p className="mt-1 text-sm">
          {fill(w.textsApproved, {
            date: longDate(path.revisions.textsApprovedAt, locale),
          })}
        </p>
      )}

      {path.materials.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg tracking-[0.05em]">{w.materialsTitle}</h2>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {path.materials.map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3"
              >
                <span className="min-w-0 font-medium">{m.label}</span>
                <span className="shrink-0 text-sm text-muted">
                  {statusLabel(m.status)}
                  {m.due && m.status !== "done" && m.status !== "received" && (
                    <> · {fill(w.dueOn, { date: longDate(m.due, locale) })}</>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {path.features.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg tracking-[0.05em]">{w.featuresTitle}</h2>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {path.features.map((f) => (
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
                <span className="shrink-0 text-sm text-muted">{statusLabel(f.status)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {path.extras.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg tracking-[0.05em]">{w.extrasTitle}</h2>
          <ul className="mt-4 divide-y divide-border border-y border-border">
            {path.extras.map((e) => (
              <li
                key={e.id}
                className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3"
              >
                <span className="min-w-0 font-medium">{e.title}</span>
                <span className="shrink-0 text-sm text-muted">
                  {cash(e.amount)} · {statusLabel(e.status)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
