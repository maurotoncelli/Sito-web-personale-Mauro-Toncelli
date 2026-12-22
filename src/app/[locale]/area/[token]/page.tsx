import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContractSection } from "@/components/area/ContractSection";
import { DeliveryGallery, type GalleryItem } from "@/components/area/DeliveryGallery";
import { DownloadButton } from "@/components/area/DownloadButton";
import { NoteActions } from "@/components/area/NoteActions";
import { QuoteAccept } from "@/components/area/QuoteAccept";
import { ReadMore } from "@/components/area/ReadMore";
import { RatePay } from "@/components/area/RatePay";
import { WebPathSection } from "@/components/area/WebPathSection";
import { WeddingShowcasePage } from "@/components/area/WeddingShowcasePage";
import { WeddingCover, WeddingStory, WeddingText } from "@/components/area/WeddingStory";
import { WeddingMoodboard } from "@/components/area/WeddingMoodboard";
import weddingStyles from "@/components/area/wedding.module.css";
import { buttonPrimary, buttonSecondary, type AreaAuth } from "@/components/area/api";
import { getMessages, isLocale } from "@/i18n";
import { getAreaMessages, type AreaMessages } from "@/i18n/area";
import { getAreaPrivacy } from "@/i18n/area/privacy";
import { weddingCopy } from "@/i18n/area/wedding";
import { getShowcaseMessages } from "@/i18n/showcase";
import { isPreview, jobFromToken } from "@/lib/area/auth";
import { addEvent, eventsForJob, recentEventCount } from "@/lib/area/db";
import { dateTime, fileSize, fill, longDate, money, plainAmount } from "@/lib/area/format";
import { isShowcaseToken } from "@/lib/area/showcase";
import { buildView, contractPdfDays, type DeliveryView, type RateState, type RateView } from "@/lib/area/state";
import { fileUrl } from "@/lib/area/storage";
import { stripeEnabled } from "@/lib/area/stripe";
import { weddingView } from "@/lib/area/wedding";

/**
 * Pagina personale di un lavoro. Si apre solo con il codice segreto del link.
 * Lo stato si ricalcola a ogni apertura (copia di FlowDesk + eventi online),
 * quindi la pagina non va mai in memoria e non va nei motori di ricerca.
 */

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: string; token: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

/** Miniature e anteprime: indirizzi validi un paio d'ore, uguali per un'ora. */
const VIEW_SECONDS = 2 * 3600;
const VIEW_DEDUPE_MINUTES = 30;
/** Anteprime dei link (WhatsApp, Telegram…) e robot: non sono una visita del cliente. */
const BOTS = /bot|crawl|spider|preview|whatsapp|facebookexternalhit|telegram|slack|skype|discord|twitter|linkedin|curl|wget|headless/i;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, token } = await params;
  if (isShowcaseToken(token)) {
    const s = getShowcaseMessages(locale);
    return {
      title: s.metaTitle,
      robots: { index: false, follow: false, nocache: true },
      referrer: "no-referrer",
      alternates: {},
    };
  }
  const t = getAreaMessages(locale);
  // Titolo generico: nell'anteprima del link non compaiono né cliente né lavoro.
  return {
    title: t.metaTitle,
    description: t.privacy,
    robots: { index: false, follow: false, nocache: true },
    referrer: "no-referrer",
    alternates: {},
  };
}

const BADGE: Record<RateState, string> = {
  paid: "border-emerald-600/40 text-emerald-700 dark:text-emerald-400",
  review: "border-amber-600/40 text-amber-700 dark:text-amber-400",
  overdue: "border-red-600/40 text-red-700 dark:text-red-400",
  due: "border-foreground text-foreground",
  planned: "border-border text-muted",
};

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span
      className={`inline-block border px-2.5 py-1 text-[11px] font-medium tracking-[0.15em] uppercase leading-none ${className}`}
    >
      {children}
    </span>
  );
}

function Section({
  id,
  number,
  title,
  children,
}: {
  id: string;
  number: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mt-14 scroll-mt-28 border-t border-border pt-12 md:mt-20 md:pt-16">
      <p className="eyebrow" dir="ltr">
        {String(number).padStart(2, "0")}
      </p>
      <h2 className="mt-2 text-2xl md:text-3xl">{title}</h2>
      <div className="mt-8">{children}</div>
    </section>
  );
}

export default async function AreaJobPage({ params, searchParams }: Props) {
  const { locale, token } = await params;
  if (!isLocale(locale)) notFound();
  if (isShowcaseToken(token)) {
    return <WeddingShowcasePage locale={locale} token={token} />;
  }
  const job = await jobFromToken(token);
  if (!job) notFound();

  const query = await searchParams;
  const previewSignature = typeof query.anteprima === "string" ? query.anteprima : undefined;
  const preview = isPreview(job.tokenHash, previewSignature);

  if (!preview) {
    const userAgent = (await headers()).get("user-agent") ?? "";
    if (
      userAgent &&
      !BOTS.test(userAgent) &&
      (await recentEventCount(job.jobCode, ["page_viewed"], VIEW_DEDUPE_MINUTES)) === 0
    ) {
      await addEvent(job.jobCode, "page_viewed", {
        locale,
        device: /mobile|iphone|android/i.test(userAgent) ? "mobile" : "desktop",
      });
    }
  }

  const t = getAreaMessages(locale);
  const common = getMessages(locale).common;
  const view = buildView(job.snapshot, await eventsForJob(job.jobCode));
  const s = view.snapshot;
  const wedding = weddingView(view);
  const moodboard = wedding && wedding.days >= 0 && s.contact.email;
  const auth: AreaAuth = { token, locale, preview: preview ? previewSignature : undefined };
  const cardEnabled = stripeEnabled() && !preview;
  const cash = (amount: number) => money(amount, s.currency, locale);
  const rateName = (r: RateView) =>
    r.label || fill(t.pay.rateN, { n: view.rates.indexOf(r) + 1, total: view.rates.length });

  const deliveries = await Promise.all(view.deliveries.map((d) => prepareDelivery(d)));

  const accepted = view.quote.accepted;
  const hasQuote = Boolean(s.quote && s.quote.items.length > 0 && !wedding?.confirmed.length);
  const hasContract = Boolean(s.contract && view.contract.status !== "none");
  const contractBeforePay = hasContract && view.contract.status === "open";
  // Contratto firmato dalla pagina con le sue rate: è già un lavoro, anche se
  // FlowDesk non l'ha ancora registrato.
  const signedPending = Boolean(view.contract.signed?.pending);
  // Un preventivo ancora aperto è sempre la prima cosa della pagina.
  const quoteFirst =
    view.quote.status === "open" ||
    view.quote.status === "expired" ||
    (s.kind === "quote" && !accepted && !signedPending && hasQuote);
  const sections = [
    wedding?.info.plan.length && "programma",
    wedding && "servizio",
    moodboard && "idee",
    quoteFirst && hasQuote && "preventivo",
    contractBeforePay && "contratto",
    view.rates.length > 0 && "pagamenti",
    hasContract && !contractBeforePay && "contratto",
    deliveries.length > 0 && "file",
    view.notes.length > 0 && "brief",
    !quoteFirst && hasQuote && "preventivo",
    s.documents.length > 0 && "documenti",
    s.updates.length > 0 && "aggiornamenti",
    !wedding && s.info && "info",
    "contatti",
  ].filter(Boolean) as string[];
  const number = (id: string) => sections.indexOf(id) + 1;

  const when = [
    longDate(s.dates.start, locale),
    [s.dates.startTime, s.dates.endTime].filter(Boolean).join("–") +
      (wedding?.provisional && s.dates.startTime ? ` (${weddingCopy[locale].provisional})` : ""),
  ]
    .filter(Boolean)
    .join(" · ");
  const where = [s.place.address, s.place.city].filter(Boolean).join(", ");
  const facts = [
    { label: t.facts.client, value: wedding?.names.includes("&") ? wedding.names : s.client.name },
    { label: t.facts.when, value: when },
    { label: t.facts.where, value: where },
    { label: t.facts.delivery, value: longDate(s.dates.delivery, locale) },
    // Finché il cliente sceglie le opzioni, il totale è quello che compone lui.
    {
      label: t.facts.total,
      // Appena accettato vale il totale accettato, anche se FlowDesk non l'ha ancora registrato.
      value: quoteFirst || wedding
        ? ""
        : view.quote.accepted?.pending
          ? cash(view.quote.accepted.total)
          : signedPending && typeof view.contract.signed?.choicePrice === "number"
            ? cash(view.contract.signed.choicePrice)
            : s.total
            ? cash(s.total)
            : "",
    },
  ].filter((f) => f.value);

  // «Fino al…»: si scrive il giorno prima della scadenza, così quel giorno il
  // PDF si scarica davvero fino a sera.
  const contractPdfLastDay = view.contract.pdfUntil
    ? new Date(Date.parse(view.contract.pdfUntil) - 86400000).toISOString().slice(0, 10)
    : null;
  const contractSection = hasContract && s.contract && (
    <Section id="contratto" number={number("contratto")} title={t.contract.title}>
      <ContractSection
        auth={auth}
        contract={s.contract}
        signed={view.contract.signed}
        pdfUntil={contractPdfLastDay ? longDate(contractPdfLastDay, locale) : null}
        pdfDays={contractPdfDays()}
        privacyHref={`/${locale}/area/privacy`}
        privacyLabel={getAreaPrivacy(locale).linkLabel}
        planLabels={{ title: t.quote.planTitle, onDelivery: t.quote.dueDelivery, byDate: t.quote.dueDate }}
        currency={s.currency}
        hasRates={view.rates.length > 0}
        previewNote={t.previewBanner}
        t={t.contract}
      />
    </Section>
  );

  const quoteSection = s.quote && hasQuote && (
    <Section id="preventivo" number={number("preventivo")} title={t.quote.title}>
      {view.quote.status === "open" && s.quote.accept ? (
        <QuoteAccept
          auth={auth}
          items={s.quote.items}
          accept={s.quote.accept}
          currency={s.currency}
          validUntil={s.quote.validUntil}
          jobTerms={s.quote.terms}
          questionAt={view.quote.questionAt ? dateTime(view.quote.questionAt, locale) : undefined}
          previewNote={t.previewBanner}
          t={t.quote}
        />
      ) : accepted ? (
        <div className="max-w-4xl">
          <div className="border border-emerald-600/40 bg-emerald-500/10 p-5 md:p-7">
            <p className="text-lg font-medium">
              {fill(t.quote.acceptedBy, { name: accepted.name, date: dateTime(accepted.at, locale) })}
            </p>
            {accepted.pending && <p className="mt-2 text-sm">{t.quote.acceptedPending}</p>}
          </div>
          <ul className="mt-6 divide-y divide-border border-y border-border">
            {accepted.items.map((item, i) => (
              <li key={i} className="flex flex-wrap items-start justify-between gap-x-8 gap-y-1 py-4">
                <p className="min-w-0 max-w-2xl font-medium">{item.name}</p>
                <p className="font-medium">{cash(item.subtotal)}</p>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xl font-bold">
            {t.quote.acceptedTotal} {cash(accepted.total)}
          </p>
          {s.quote.accept?.priceNote && (
            <p className="mt-1 text-sm text-muted">{s.quote.accept.priceNote}</p>
          )}
          <p className="mt-4 text-sm text-muted">
            {t.quote.acceptedHash}:{" "}
            <span className="break-all" dir="ltr">
              {accepted.recordHash}
            </span>
          </p>
          {(s.quote.terms || (s.quote.accept?.documents.length ?? 0) > 0) && (
            <div className="mt-8 border-t border-border">
              {[
                ...(s.quote.terms ? [{ key: "job", title: t.quote.jobTerms, text: s.quote.terms }] : []),
                ...(s.quote.accept?.documents ?? []).map((doc) => ({
                  key: doc.id,
                  title: `${{ terms: t.quote.docTerms, withdrawal: t.quote.docWithdrawal, privacy: t.quote.docPrivacy }[doc.id]} · ${fill(t.quote.docVersion, { n: doc.version })}`,
                  text: doc.text,
                })),
              ].map((doc) => (
                <ReadMore
                  key={doc.key}
                  title={doc.title}
                  text={doc.text}
                  more={t.quote.readMore}
                  less={t.quote.readLess}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {view.quote.status === "expired" && (
            <p className="mb-6 max-w-3xl border border-amber-600/40 bg-amber-500/10 px-4 py-3">
              {fill(t.quote.expired, { date: longDate(s.quote.validUntil, locale) })}
            </p>
          )}
            <ul className="max-w-4xl divide-y divide-border border-y border-border">
              {s.quote.items.map((item, i) => (
                <li key={i} className="flex flex-wrap items-start justify-between gap-x-8 gap-y-1 py-4">
                  <div className="min-w-0 max-w-2xl">
                    <p className="font-medium">
                      {item.name}
                      {item.optionGroup && (
                        <span className="ms-3 text-[11px] tracking-[0.15em] uppercase text-muted">
                          {fill(t.quote.option, { group: item.optionGroup })}
                        </span>
                      )}
                      {item.isOptional && (
                        <span className="ms-3 text-[11px] tracking-[0.15em] uppercase text-muted">
                          {t.quote.optional}
                        </span>
                      )}
                    </p>
                    {item.description && (
                      <p className="mt-1 whitespace-pre-line text-sm text-muted">{item.description}</p>
                    )}
                    {item.quantity && item.rate && item.quantity !== 1 ? (
                      <p className="mt-1 text-sm text-muted" dir="ltr">
                        {item.quantity} {item.unit ?? ""} × {cash(item.rate)}
                      </p>
                    ) : null}
                  </div>
                  <p className="font-medium">{cash(item.subtotal)}</p>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-xl font-bold">
              {s.quote.min !== s.quote.max
                ? fill(t.quote.range, { min: cash(s.quote.min), max: cash(s.quote.max) })
                : `${t.quote.total} ${cash(s.quote.max)}`}
            </p>
            {(s.quote.priceNote || s.quote.validUntil) && (
              <p className="mt-1 text-sm text-muted">
                {[
                  s.quote.priceNote,
                  s.quote.validUntil ? fill(t.quote.validUntil, { date: longDate(s.quote.validUntil, locale) }) : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            {s.quote.terms && (
              <div className="mt-8 max-w-4xl border-y border-border">
                <ReadMore
                  title={t.quote.jobTerms}
                  text={s.quote.terms}
                  more={t.quote.readMore}
                  less={t.quote.readLess}
                />
              </div>
            )}
            {s.kind === "quote" && view.quote.status === "none" && (
              <div className="mt-8 max-w-4xl border border-border p-6 md:p-8">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className={`${buttonPrimary} cursor-not-allowed opacity-45 hover:opacity-45`}
                  >
                    {t.quote.payDisabledCta}
                  </button>
                  {s.contact.whatsapp && (
                    <a
                      href={`https://wa.me/${s.contact.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`${s.title} (${s.jobCode})`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonSecondary}
                    >
                      {t.contact.whatsapp}
                    </a>
                  )}
                  {s.contact.email && (
                    <a
                      href={`mailto:${s.contact.email}?subject=${encodeURIComponent(`${s.title} (${s.jobCode})`)}`}
                      className="text-sm underline underline-offset-4"
                    >
                      {s.contact.email}
                    </a>
                  )}
                </div>
                <p className="mt-4 max-w-2xl text-sm text-muted">{t.quote.payDisabledNote}</p>
              </div>
            )}
        </>
      )}
    </Section>
  );

  return (
    <>
    {wedding && preview && (
      <p className="bg-surface px-5 py-2 text-center text-sm">{t.previewBanner}</p>
    )}
    {wedding && <WeddingCover wedding={wedding} s={s} locale={locale} t={t} sections={sections} />}
    <div className={wedding ? weddingStyles.story : "mx-auto max-w-[1400px] px-5 py-16 md:px-8 md:py-24"}>
      {!wedding && preview && (
        <p className="mb-8 border border-amber-600/40 bg-amber-500/10 px-4 py-3 text-sm">
          {t.previewBanner}
        </p>
      )}
      {query.pagamento === "ok" && (
        <p className="mb-8 border border-emerald-600/40 bg-emerald-500/10 px-4 py-3 text-sm">
          {t.pay.cardBack}
        </p>
      )}

      <header className={wedding && view.next.kind === "none" ? "" : "grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-16"}>
        <div>
          {!wedding && <p className="eyebrow">
            {t.eyebrow}
            {s.kind === "quote" && ` · ${accepted ? t.quote.acceptedTitle : t.quoteTag}`}
          </p>}
          {!wedding && <h1 className="mt-2 text-3xl md:text-5xl">{s.title}</h1>}
          {!wedding && <p className="mt-4 text-sm text-muted">
            {t.code}{" "}
            <span className="font-medium text-foreground" dir="ltr">
              {s.jobCode}
            </span>
          </p>}
          <dl className={wedding && view.next.kind === "none" ? "grid gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr" : "mt-8 grid max-w-2xl gap-x-10 gap-y-5 sm:grid-cols-2"}>
            {facts.map((f) => (
              <div key={f.label}>
                <dt className="text-[11px] font-medium tracking-[0.15em] uppercase text-muted">
                  {f.label}
                </dt>
                <dd className="mt-0.5">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        {(!wedding || view.next.kind !== "none") && <NextBox view={view} t={t} locale={locale} cash={cash} rateName={rateName} />}
      </header>

      {/* Con percorso siti web le tappe verdi stanno in WebPathSection. */}
      {!view.webPath && s.phase && s.phase.steps.length > 0 && (
        <nav aria-label={t.phase.title} className="mt-12 md:mt-16">
          <p className="eyebrow">{t.phase.title}</p>
          <ol
            className={
              s.phase.steps.length > 6
                ? "mt-4 grid gap-2 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
                : "mt-4 grid gap-2 sm:grid-flow-col sm:auto-cols-fr"
            }
          >
            {s.phase.steps.map((step, i) => {
              const done = i < s.phase!.current;
              const now = i === s.phase!.current;
              const steps = t.phase.steps as Record<string, string>;
              return (
                <li
                  key={`${step}-${i}`}
                  aria-current={now ? "step" : undefined}
                  className={`border-t-2 pt-3 text-[13px] font-medium tracking-[0.1em] uppercase ${
                    now
                      ? "border-foreground"
                      : done
                        ? "border-emerald-600 text-emerald-700 dark:text-emerald-400"
                        : "border-border text-muted/60"
                  }`}
                >
                  {done && <span aria-hidden="true">✓ </span>}
                  {steps[step] ?? step}
                </li>
              );
            })}
          </ol>
        </nav>
      )}

      {view.webPath && (
        <WebPathSection
          path={view.webPath}
          t={t}
          locale={locale}
          currency={s.currency}
          auth={auth}
        />
      )}

      {wedding && <WeddingStory wedding={wedding} s={s} locale={locale} t={t} />}
      {moodboard && (
        <Section id="idee" number={number("idee")} title={weddingCopy[locale].ideas}>
          <WeddingMoodboard locale={locale} email={moodboard} subject={s.title} imageLabel={common.openImage} />
        </Section>
      )}

      {quoteFirst && quoteSection}

      {contractBeforePay && contractSection}

      {view.rates.length > 0 && (
        <Section id="pagamenti" number={number("pagamenti")} title={t.pay.title}>
          <ul className="grid gap-4">
            {view.rates.map((r) => {
              const fields = s.bank
                ? [
                    { label: t.pay.beneficiary, value: s.bank.beneficiary },
                    {
                      label: t.pay.iban,
                      value: s.bank.iban.replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim(),
                      copy: s.bank.iban.replace(/\s+/g, ""),
                    },
                    { label: t.pay.bic, value: s.bank.bic ?? "" },
                    { label: t.pay.bank, value: s.bank.bankName ?? "" },
                    { label: t.pay.amount, value: cash(r.amount), copy: plainAmount(r.amount) },
                    { label: t.pay.reference, value: r.reference },
                  ].filter((f) => f.value)
                : [];
              return (
                <li key={r.id} className="border border-border p-5 md:p-7">
                  <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
                    <div>
                      <h3 className="text-lg">{rateName(r)}</h3>
                      <p className="mt-1 text-sm text-muted">
                        <span dir="ltr">{r.reference}</span>
                        {r.state !== "paid" && r.dueDate && (
                          <> · {fill(t.pay.dueOn, { date: longDate(r.dueDate, locale) })}</>
                        )}
                        {r.state === "paid" && r.paidOn && (
                          <> · {fill(t.pay.paidOn, { date: longDate(r.paidOn, locale) })}</>
                        )}
                        {r.state === "overdue" && r.daysLate > 1 && (
                          <> · {fill(t.pay.lateDays, { days: r.daysLate })}</>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <Badge className={BADGE[r.state]}>{t.pay[r.state]}</Badge>
                      <p className="text-2xl font-bold">{r.payable ? cash(r.amount) : "—"}</p>
                    </div>
                  </div>

                  {!r.payable && r.state !== "paid" && (
                    <p className="mt-4 text-sm text-muted">{t.pay.toDefine}</p>
                  )}
                  {r.state === "review" && (
                    <p className="mt-4 text-sm">
                      {fill(t.pay.declaredOn, { date: dateTime(r.transferDeclaredAt, locale) })}
                    </p>
                  )}
                  {r.payable && r.state !== "paid" && r.state !== "review" && (
                    <RatePay
                      auth={auth}
                      rateId={r.id}
                      fields={fields}
                      cardEnabled={cardEnabled}
                      defaultOpen={view.next.kind === "pay" && view.next.rate.id === r.id}
                      t={t.pay}
                    />
                  )}
                </li>
              );
            })}
          </ul>
          <dl className="mt-6 flex flex-wrap gap-x-12 gap-y-3">
            <div>
              <dt className="text-[11px] font-medium tracking-[0.15em] uppercase text-muted">
                {t.pay.totalPaid}
              </dt>
              <dd className="text-xl font-bold">{cash(view.totalPaid)}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium tracking-[0.15em] uppercase text-muted">
                {t.pay.totalDue}
              </dt>
              <dd className="text-xl font-bold">{cash(view.totalDue)}</dd>
            </div>
          </dl>
          {wedding && wedding.difference > 0 && (
            <p className="mt-4 text-muted">{fill(weddingCopy[locale].difference, { amount: cash(wedding.difference) })}</p>
          )}
          {wedding && wedding.info.payment.length > 0 && (
            <div className="mt-6">
              <WeddingText chapters={wedding.info.payment.map((c) => ({ ...c, title: "" }))} />
            </div>
          )}
        </Section>
      )}

      {!contractBeforePay && contractSection}

      {deliveries.length > 0 && (
        <Section id="file" number={number("file")} title={t.files.title}>
          <div className="grid gap-14">
            {deliveries.map(({ d, media, files, zips, canDownload }) => (
              <article key={d.id}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <h3 className="text-xl">{d.title}</h3>
                  <Badge className={canDownload ? BADGE.paid : BADGE.planned}>
                    {canDownload ? t.files.unlocked : t.files.locked}
                  </Badge>
                  {d.items.length > 0 && (
                    <span className="text-sm text-muted">{fill(t.files.count, { n: d.items.length })}</span>
                  )}
                </div>
                {d.note && <p className="mt-3 max-w-3xl whitespace-pre-line text-muted">{d.note}</p>}

                {d.expired ? (
                  <p className="mt-4 max-w-3xl">
                    {fill(t.files.expired, { date: longDate(d.expiresAt, locale) })}
                  </p>
                ) : !d.unlocked ? (
                  <div className="mt-4 max-w-3xl">
                    <p>
                      {lockMessage(d, t, cash, rateName)}
                      {media.length > 0 && ` ${t.files.previewHint}`}
                    </p>
                    {d.lockRate?.payable && d.lockRate.state !== "review" && (
                      <a href="#pagamenti" className={`${buttonPrimary} mt-4 inline-block`}>
                        {t.files.payToUnlock}
                      </a>
                    )}
                  </div>
                ) : (
                  d.expiresAt && (
                    <p className="mt-3 text-sm text-muted">
                      {fill(t.files.expiresOn, { date: longDate(d.expiresAt, locale) })}
                    </p>
                  )
                )}

                {canDownload && zips.length > 0 && (
                  <div className="mt-6 flex flex-wrap gap-3">
                    {zips.map((z) => (
                      <DownloadButton
                        key={`${z.variant}-${z.part}`}
                        auth={auth}
                        request={{ deliveryId: d.id, zip: { variant: z.variant, part: z.part } }}
                        label={`${t.files.downloadAll} · ${z.variant === "web" ? t.files.web : t.files.full}`}
                        hint={[
                          z.variant === "web" ? t.files.webHint : t.files.fullHint,
                          z.parts > 1 ? fill(t.files.part, { n: z.part, total: z.parts }) : "",
                          fileSize(z.size, locale),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        busyLabel={t.files.preparing}
                        errorLabel={t.files.error}
                        variant={z.variant === "web" ? "primary" : "secondary"}
                      />
                    ))}
                  </div>
                )}

                {canDownload && d.link && (
                  <a
                    href={d.link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${buttonSecondary} mt-6 inline-block`}
                  >
                    {d.link.label || t.files.openLink}
                  </a>
                )}

                {media.length > 0 && (
                  <div className="mt-6">
                    <DeliveryGallery
                      auth={auth}
                      deliveryId={d.id}
                      unlocked={canDownload}
                      items={media}
                      t={t.files}
                      common={common}
                    />
                  </div>
                )}

                {files.length > 0 && (
                  <ul className="mt-6 divide-y divide-border border-y border-border">
                    {files.map((f) => (
                      <li key={f.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
                        <p className="min-w-0">
                          <span className="break-words" dir="ltr">
                            {f.name}
                          </span>
                          {f.size > 0 && (
                            <span className="ms-3 text-sm text-muted">{fileSize(f.size, locale)}</span>
                          )}
                        </p>
                        {canDownload && (
                          <DownloadButton
                            auth={auth}
                            request={{ deliveryId: d.id, itemId: f.id, variant: "full" }}
                            label={t.files.download}
                            busyLabel={t.files.preparing}
                            errorLabel={t.files.error}
                            variant="secondary"
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        </Section>
      )}

      {view.notes.length > 0 && (
        <Section id="brief" number={number("brief")} title={t.notes.title}>
          <p className="max-w-3xl text-muted">{t.notes.intro}</p>
          <ul className="mt-8 grid gap-4">
            {view.notes.map((n) => (
              <li key={n.id} id={`punto-${n.id}`} className="scroll-mt-28 border border-border p-5 md:p-7">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Badge className={BADGE.due}>{t.notes[n.kind]}</Badge>
                  <time dateTime={n.createdAt} className="text-sm text-muted">
                    {dateTime(n.createdAt, locale)}
                  </time>
                  {n.needsAck && !n.acknowledgedAt && (
                    <Badge className={BADGE.review}>{t.notes.toConfirm}</Badge>
                  )}
                </div>
                {n.title && <h3 className="mt-4 text-lg">{n.title}</h3>}
                <p className="mt-3 max-w-3xl whitespace-pre-line">{n.text}</p>

                {n.acknowledgedAt && (
                  <p className="mt-4 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                    ✓{" "}
                    {fill(t.notes.confirmedBy, {
                      name: n.acknowledgedBy || s.client.name,
                      date: dateTime(n.acknowledgedAt, locale),
                    })}
                  </p>
                )}
                {n.comments.length > 0 && (
                  <ul className="mt-5 grid max-w-3xl gap-3 border-s-2 border-border ps-4">
                    {n.comments.map((c, i) => (
                      <li key={i}>
                        <p className="text-sm text-muted">
                          {c.name} · {dateTime(c.at, locale)}
                        </p>
                        <p className="whitespace-pre-line">{c.text}</p>
                      </li>
                    ))}
                  </ul>
                )}
                <NoteActions
                  auth={auth}
                  noteId={n.id}
                  canConfirm={n.needsAck && !n.acknowledgedAt}
                  t={t.notes}
                />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {!quoteFirst && quoteSection}

      {s.documents.length > 0 && (
        <Section id="documenti" number={number("documenti")} title={t.docs.title}>
          <ul className="max-w-4xl divide-y divide-border border-y border-border">
            {s.documents.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="font-medium">{doc.title || t.docs[doc.type]}</p>
                  <p className="text-sm text-muted">
                    {[t.docs[doc.type], longDate(doc.date, locale), fileSize(doc.size, locale)]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <DownloadButton
                  auth={auth}
                  request={{ documentId: doc.id }}
                  label={t.files.download}
                  busyLabel={t.files.preparing}
                  errorLabel={t.files.error}
                  variant="secondary"
                />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {s.updates.length > 0 && (
        <Section id="aggiornamenti" number={number("aggiornamenti")} title={t.updates.title}>
          <ol className="grid max-w-3xl gap-6 border-s-2 border-border ps-5">
            {s.updates.map((u) => (
              <li key={u.id}>
                <time dateTime={u.date} className="text-sm text-muted">
                  {longDate(u.date, locale)}
                  {u.time && ` · ${u.time}`}
                </time>
                <p className="mt-1 whitespace-pre-line">{u.note}</p>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {!wedding && s.info && (
        <Section id="info" number={number("info")} title={t.info.title}>
          <p className="max-w-3xl whitespace-pre-line">{s.info}</p>
        </Section>
      )}

      <Section id="contatti" number={number("contatti")} title={t.contact.title}>
        {wedding && <p className="mb-3 text-sm text-muted">{t.code} <bdi>{s.jobCode}</bdi></p>}
        <p className="max-w-3xl text-muted">{t.contact.intro}</p>
        <p className="mt-4 text-lg font-medium">{s.contact.name}</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-4">
          {s.contact.whatsapp && (
            <a
              href={`https://wa.me/${s.contact.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`${s.title} (${s.jobCode})`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonPrimary}
            >
              {t.contact.whatsapp}
            </a>
          )}
          {s.contact.email && (
            <a href={`mailto:${s.contact.email}?subject=${encodeURIComponent(`${s.title} (${s.jobCode})`)}`} className="underline underline-offset-4">
              {s.contact.email}
            </a>
          )}
          {s.contact.phone && (
            <a href={`tel:${s.contact.phone.replace(/[^\d+]/g, "")}`} className="underline underline-offset-4" dir="ltr">
              {s.contact.phone}
            </a>
          )}
        </div>
        <p className="mt-12 max-w-3xl text-sm text-muted">
          {t.privacy}{" "}
          <Link href={`/${locale}/area/privacy`} className="underline underline-offset-4 hover:text-foreground">
            {getAreaPrivacy(locale).linkLabel}
          </Link>
        </p>
      </Section>
    </div>
    </>
  );
}

/** Il riquadro in alto: una sola cosa da fare, la più importante. */
function NextBox({
  view,
  t,
  locale,
  cash,
  rateName,
}: {
  view: ReturnType<typeof buildView>;
  t: AreaMessages;
  locale: string;
  cash: (amount: number) => string;
  rateName: (r: RateView) => string;
}) {
  const next = view.next;
  let text = t.next.none;
  let cta: { href: string; label: string } | null = null;

  if (next.kind === "quote") {
    text = t.quote.next;
    cta = { href: "#preventivo", label: t.quote.nextCta };
  } else if (next.kind === "contract") {
    text = t.contract.next;
    cta = { href: "#contratto", label: t.contract.nextCta };
  } else if (
    next.kind === "none" &&
    view.snapshot.kind === "quote" &&
    !view.quote.accepted &&
    Boolean(view.snapshot.quote?.items.length)
  ) {
    text = t.quote.nextReadOnly;
    cta = { href: "#preventivo", label: t.quote.nextCta };
  } else if (next.kind === "pay") {
    const values = {
      rate: rateName(next.rate),
      amount: cash(next.rate.amount),
      date: longDate(next.rate.dueDate, locale),
      delivery: next.delivery?.title ?? "",
    };
    text = next.delivery
      ? fill(t.next.payLocked, values)
      : next.rate.state === "overdue"
        ? fill(t.next.payOverdue, values)
        : next.rate.dueDate
          ? fill(t.next.payDue, values)
          : fill(t.next.payDueNoDate, values);
    cta = { href: "#pagamenti", label: t.next.payCta };
  } else if (next.kind === "confirm") {
    text = fill(t.next.confirm, { title: next.note.title || t.notes[next.note.kind] });
    cta = { href: `#punto-${next.note.id}`, label: t.next.confirmCta };
  } else if (next.kind === "download") {
    text = fill(t.next.download, { delivery: next.delivery.title });
    cta = { href: "#file", label: t.next.downloadCta };
  }

  return (
    <aside
      className={`self-start border p-6 md:p-8 ${cta ? "border-foreground" : "border-border bg-surface"}`}
    >
      <p className="eyebrow">{t.next.title}</p>
      <p className="mt-3 text-lg leading-snug font-medium md:text-xl">{text}</p>
      {cta && (
        <a href={cta.href} className={`${buttonPrimary} mt-6 inline-block`}>
          {cta.label}
        </a>
      )}
    </aside>
  );
}

function lockMessage(
  d: DeliveryView,
  t: AreaMessages,
  cash: (amount: number) => string,
  rateName: (r: RateView) => string
): string {
  if (d.lockRate?.state === "review") return t.files.lockedReview;
  if (d.rule.kind === "rate" && d.lockRate) {
    return fill(t.files.lockedByRate, {
      rate: rateName(d.lockRate),
      amount: d.lockRate.payable ? cash(d.lockRate.amount) : "—",
    });
  }
  if (d.rule.kind === "all") return t.files.lockedByAll;
  return t.files.lockedManual;
}

/**
 * Prepara una consegna per la pagina. I percorsi nell'archivio non escono
 * mai: al browser arrivano solo indirizzi firmati e temporanei, e solo delle
 * versioni che in quel momento si possono vedere (bloccata = filigrana).
 */
async function prepareDelivery(d: DeliveryView) {
  const canDownload = d.unlocked && !d.expired;
  const media: GalleryItem[] = [];
  const files: { id: string; name: string; size: number }[] = [];

  for (const item of d.items) {
    const v = item.variants;
    const isVideo = item.kind === "video";
    // Stessa scelta di /play: un video sbloccato senza copia leggera si guarda
    // dall'originale.
    const viewRef = canDownload ? (v.web ?? v.preview ?? (isVideo ? v.full : undefined)) : v.preview;
    // Bloccata: anche la miniatura è quella con la filigrana.
    const thumbRef = canDownload ? v.thumb : (v.lthumb ?? v.preview);
    if (item.kind !== "file" && thumbRef && viewRef) {
      // L'indirizzo di un video non entra nella pagina: lo chiede il
      // visualizzatore a /play quando il cliente preme play.
      const [thumb, view] = await Promise.all([
        fileUrl(thumbRef.key, { expires: VIEW_SECONDS, stable: true }),
        isVideo ? "" : fileUrl(viewRef.key, { expires: VIEW_SECONDS, stable: true }),
      ]);
      media.push({
        id: item.id,
        name: item.name,
        kind: item.kind,
        thumb,
        view,
        hasWeb: Boolean(v.web),
        hasFull: Boolean(v.full),
      });
    } else {
      files.push({ id: item.id, name: item.name, size: (v.full ?? v.web)?.size ?? 0 });
    }
  }

  const zips = [...d.zips]
    .sort((a, b) => (a.variant === b.variant ? a.part - b.part : a.variant === "web" ? -1 : 1))
    .map((z) => ({ variant: z.variant, part: z.part, parts: z.parts, size: z.size }));

  // Il link esterno di una consegna bloccata non arriva al browser.
  const safe: DeliveryView = canDownload ? d : { ...d, link: undefined };
  return { d: safe, media, files, zips, canDownload };
}
