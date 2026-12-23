import { getMessages, type Locale } from "@/i18n";
import { getAreaMessages } from "@/i18n/area";
import { deliveryCopy } from "@/i18n/area/deliveries";
import { lockMessage, prepareDelivery, type PreparedDelivery } from "@/lib/area/delivery";
import { fileSize, fill, longDate } from "@/lib/area/format";
import type { AreaView, DeliveryView } from "@/lib/area/state";
import { DeliveryGallery, LazyVideo } from "./DeliveryGallery";
import { DownloadButton } from "./DownloadButton";
import { buttonPrimary, type AreaAuth } from "./api";

/** Tutte le consegne restano nella scheda del lavoro. Solo il server riceve la vista completa. */
export async function JobDeliveries({ auth, locale, view }: {
  auth: AreaAuth;
  locale: Locale;
  view: AreaView;
}) {
  const t = getAreaMessages(locale);
  const copy = deliveryCopy[locale];
  const common = getMessages(locale).common;
  const entries = await Promise.all(view.deliveries.map(async (delivery) => {
    const d = await prepareDelivery(delivery);
    return { delivery, d };
  }));
  const galleries = entries.filter(({ d }) => d.media.length);
  const downloads = entries.filter(({ d }) => !d.media.length);
  const available = entries.some(({ d }) => d.canDownload);

  function content({ delivery, d }: { delivery: DeliveryView; d: PreparedDelivery }) {
    const drive = /^https:\/\/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\//i.test(d.link?.url ?? "");
    const single = d.media.length === 1 && d.media[0].kind === "video" ? d.media[0] : null;
    const busy = { busyLabel: t.files.preparing, errorLabel: t.files.error, auth };
    return (
      <article key={d.id} className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h3 className="text-xl" dir="auto">{d.title}</h3>
          {delivery.items.length > 1 && !d.expired && (
            <span className="text-sm text-muted">{fill(t.files.count, { n: delivery.items.length })}</span>
          )}
        </div>
        {d.note && <p className="mt-2 whitespace-pre-line">{d.note}</p>}
        {d.expired ? (
          <p className="mt-3">{fill(t.files.expired, { date: longDate(d.expiresAt, locale) })}</p>
        ) : !d.canDownload ? (
          <div className="mt-3">
            <p>{lockMessage(delivery, t, view.rates, view.snapshot.currency, locale)}
              {d.media.length > 0 && ` ${t.files.previewHint}`}</p>
            {delivery.lockRate?.payable && delivery.lockRate.state !== "review" && (
              <a href="#pagamenti" className="mt-3 inline-block underline underline-offset-4">{t.files.payToUnlock}</a>
            )}
          </div>
        ) : d.expiresAt && <p className="mt-2 text-sm">{fill(t.files.expiresOn, { date: longDate(d.expiresAt, locale) })}</p>}
        {d.media.length > 0 && (
          <div className="mt-4">
            {single ? (
              <div className="aspect-video w-full bg-black">
                <LazyVideo inline auth={auth} deliveryId={d.id} item={single} unlocked={d.canDownload} t={t.files} />
              </div>
            ) : (
              <DeliveryGallery auth={auth} deliveryId={d.id} unlocked={d.canDownload} items={d.media} t={t.files} common={common} />
            )}
          </div>
        )}
        {drive && !d.note && <p className="mt-3 max-w-lg leading-relaxed">{copy.folder}</p>}
        {d.link && (
          <a href={d.link?.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
            className={`${buttonPrimary} mt-5 inline-flex max-w-full items-center justify-center gap-3 text-center leading-snug focus-visible:outline-offset-4`}>
            {d.link?.label || (drive ? copy.drive : t.files.openLink)}
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" className="shrink-0 rtl:-scale-x-100">
              <path d="M6 18 18 6M6 6h12v12" />
            </svg>
          </a>
        )}
        {d.canDownload && (
          <div className="mt-4 flex flex-wrap gap-3 empty:hidden">
            {single && (["web", "full"] as const).map((variant) =>
              (variant === "web" ? single.hasWeb : single.hasFull) && (
                <DownloadButton key={variant} {...busy} request={{ deliveryId: d.id, itemId: single.id, variant }}
                  label={`${t.files.download} · ${t.files[variant]}`} variant={variant === "web" ? "primary" : "secondary"} />
              )
            )}
            {d.zips.map((z) => (
              <DownloadButton key={`${z.variant}-${z.part}`} {...busy}
                request={{ deliveryId: d.id, zip: { variant: z.variant, part: z.part } }}
                label={`${t.files.downloadAll} · ${t.files[z.variant]}`}
                hint={[z.variant === "web" ? t.files.webHint : t.files.fullHint,
                  z.parts > 1 ? fill(t.files.part, { n: z.part, total: z.parts }) : "",
                  fileSize(z.size, locale)].filter(Boolean).join(" · ")}
                variant={z.variant === "web" ? "primary" : "secondary"} />
            ))}
          </div>
        )}
        {d.files.length > 0 && (
          <ul className="mt-5 divide-y divide-border border-y border-border">
            {d.files.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <p><bdi>{f.name}</bdi> {f.size > 0 && <span className="text-sm text-muted">{fileSize(f.size, locale)}</span>}</p>
                <DownloadButton {...busy} request={{ deliveryId: d.id, itemId: f.id, variant: "full" }}
                  label={t.files.download} variant="secondary" />
              </li>
            ))}
          </ul>
        )}
      </article>
    );
  }

  return (
    <div className={`grid items-start gap-8 [overflow-wrap:anywhere] lg:gap-12 ${galleries.length && downloads.length ? "lg:grid-cols-[minmax(0,2.2fr)_minmax(19rem,1fr)]" : ""}`}>
      {galleries.length > 0 && <div className="grid min-w-0 gap-12">{galleries.map(content)}</div>}
      {(downloads.length > 0 || available) && (
        <div className="grid min-w-0 max-w-3xl gap-7">
          {downloads.map(content)}
          {available && <p className="max-w-lg border-t border-border pt-5 text-sm leading-relaxed text-muted">{copy.backup}</p>}
        </div>
      )}
    </div>
  );
}
