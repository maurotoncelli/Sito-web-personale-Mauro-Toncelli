import Image from "next/image";
import type { Locale } from "@/i18n";
import type { AreaMessages } from "@/i18n/area";
import { experienceCopy } from "@/i18n/area/experience";
import { weddingCopy } from "@/i18n/area/wedding";
import { longDate, money } from "@/lib/area/format";
import type { AreaSnapshot } from "@/lib/area/types";
import type { Wedding } from "@/lib/area/wedding";
import styles from "./wedding.module.css";

type Props = { wedding: Wedding; s: AreaSnapshot; locale: Locale; t: AreaMessages };

export function WeddingCover({ wedding, s, locale, t, sections }: Props & { sections: string[] }) {
  const w = weddingCopy[locale];
  const { days, names, venue } = wedding;
  const [left, right] = names.split(/\s+&\s+/);
  const date = longDate(s.dates.start, locale);
  const links: Record<string, string> = {
    programma: w.plan, servizio: w.package, idee: w.ideas, pagamenti: t.pay.title,
    documenti: t.docs.title, file: t.files.title, brief: t.notes.title, contatti: t.contact.title,
    contratto: t.contract.title, aggiornamenti: t.updates.title, preventivo: t.quote.title, info: t.info.title,
    prepariamoci: experienceCopy[locale].guide, grazie: experienceCopy[locale].thanks,
  };
  return (
    <>
      <header className={`${styles.cover} relative isolate flex items-end overflow-hidden bg-[#211e1b] text-white`}>
        <Image src={wedding.cover} alt="" fill priority sizes="100vw" className={`${styles.photo} -z-20 object-cover`} />
        <div aria-hidden className={`${styles.shade} absolute inset-0 -z-10`} />
        <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-end justify-between gap-x-10 gap-y-7 px-6 pt-28 pb-12 sm:px-10 md:pb-20 lg:px-16">
          <div className="min-w-0">
            <p className="flex items-center gap-4 text-sm tracking-[.25em] uppercase">
              <span className="h-px w-10 bg-white/75" aria-hidden />{w.title}
            </p>
            <h1 className={styles.names} dir="auto">
              {right ? <>{left} <em>&amp;</em> {right}</> : names}
            </h1>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base tracking-[.075em] sm:text-lg">
              <time dateTime={s.dates.start ?? undefined}>{date}</time>
              {venue && <span dir="auto" className="border-s border-white/55 ps-4">{venue}</span>}
            </p>
          </div>
          {days >= 0 && (
            <p className={styles.count}>
              {new Intl.RelativeTimeFormat(locale, { numeric: days === 0 ? "auto" : "always" })
                .formatToParts(days, "day").map((part, i) =>
                  part.type === "integer" ? <strong key={i}>{part.value}</strong> : part.value)}
            </p>
          )}
        </div>
      </header>
      <nav aria-label={t.eyebrow} className="border-b border-border">
        <div className="mx-auto flex max-w-[1360px] flex-wrap justify-center gap-x-5 gap-y-1 px-4 py-4 sm:gap-x-9 md:py-6">
          {sections.map((id) => (
            <a key={id} href={`#${id}`} className="py-2 text-[13px] font-medium tracking-[.12em] uppercase underline-offset-8 hover:underline focus-visible:underline">
              {links[id]}
            </a>
          ))}
        </div>
      </nav>
    </>
  );
}

export function WeddingText({ chapters }: { chapters: Wedding["info"]["other"] }) {
  return chapters.map((chapter, i) => (
    <div key={i} className="max-w-3xl not-first:mt-6">
      {chapter.title && <h3 className="mb-3 text-sm tracking-wider">{chapter.title}</h3>}
      <ul className="space-y-2">
        {chapter.lines.map((line, j) => (
          <li key={j} dir="auto" className="leading-relaxed">{line}</li>
        ))}
      </ul>
    </div>
  ));
}

export function WeddingStory({ wedding, s, locale, t }: Props) {
  const w = weddingCopy[locale];
  const { info, confirmed } = wedding;
  const plan = info.plan.flatMap((block) => block.lines);
  const intro = plan.length > 1 && !plan[0].includes(":") && plan[1].includes(":") ? plan.shift() : null;
  const details = [
    { title: w.day, body: info.day },
    { title: w.delivery, body: info.delivery },
    ...info.other.filter((block) => block.title).map((block) => ({ title: block.title, body: [block] })),
  ];
  return (
    <>
      {plan.length > 0 && (
        <section id="programma" className="mt-14 grid scroll-mt-32 gap-8 md:mt-20 md:grid-cols-[.8fr_1.2fr] md:items-center md:gap-16">
          <div className="relative hidden aspect-[4/5] max-h-[640px] overflow-hidden bg-surface md:block">
            <Image src={wedding.detail} alt="" fill sizes="(min-width: 1400px) 490px, 40vw" className="object-cover" />
          </div>
          <div>
            <h2 className={styles.heading}>{w.plan}</h2>
            {intro && <p className="mt-3 text-muted">{intro}</p>}
            <ol className="mt-7 ms-1 border-s border-border">
              {plan.map((line, i) => {
                const split = line.indexOf(": ");
                return (
                  <li key={i} className="relative ps-6 pb-6 last:pb-0">
                    <span aria-hidden className="absolute top-2 -start-[5px] size-[9px] rounded-full bg-[#aa8e68]" />
                    {split > 0 && <p className="mb-1 text-sm font-semibold tracking-wider uppercase">{line.slice(0, split)}</p>}
                    <p className="text-lg leading-snug">{split > 0 ? line.slice(split + 2) : line}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}
      <section id="servizio" className="mt-14 scroll-mt-32 border-t border-border pt-10 md:mt-20 md:pt-14">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className={styles.heading}>{w.package}</h2>
          {s.total != null && <p className="text-xl">{t.facts.total} · {money(s.total, s.currency, locale)}</p>}
        </div>
        <div className="mt-8 grid items-start gap-10 md:grid-cols-2 md:gap-16">
          <div>
            {confirmed.map((item, i) => (
              <div key={i} className="mb-5">
                <p className="text-lg font-medium">{item.name}</p>
                {item.subtotal > 0 && item.description && <p className="mt-1 leading-relaxed text-muted">{item.description}</p>}
              </div>
            ))}
            <WeddingText chapters={info.package} />
            {!confirmed.length && !info.package.length && <p className="text-xl">{s.title}</p>}
          </div>
          <div className="border-t border-border">
            {details.filter((d) => d.body.length).map(({ title, body }) => (
              <details key={title} className="group border-b border-border">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
                  {title}
                  <span aria-hidden className="text-2xl font-light transition-transform group-open:rotate-45">+</span>
                </summary>
                <div className="pb-6">
                  <WeddingText chapters={body.map((b) => ({ ...b, title: "" }))} />
                </div>
              </details>
            ))}
            <WeddingText chapters={info.other.filter((block) => !block.title)} />
          </div>
        </div>
      </section>
    </>
  );
}
