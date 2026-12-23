import { isRtlLocale } from "@/i18n/config";
import type { ExperienceCopy } from "@/i18n/area/experience";
import type { AreaGuide } from "@/lib/area/types";
import { SharedChecklist } from "./ExperienceActions";
import type { AreaAuth } from "./api";

export function GuideSection({ guide, auth, t, error, previewNote }: {
  guide: AreaGuide; auth: AreaAuth; t: ExperienceCopy; error: string; previewNote: string;
}) {
  // Il CRM pubblica una sola traduzione per lavoro. La lingua della guida può
  // essere diversa da quella dell'interfaccia, anche nel verso di lettura.
  const language = { lang: guide.lang, dir: isRtlLocale(guide.lang) ? "rtl" : "ltr" };
  return (
    <div className={`grid gap-10 [overflow-wrap:anywhere] lg:gap-16 ${guide.checklist.length ? "lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]" : ""}`}>
      <div className="min-w-0 max-w-3xl">
        <div {...language}>
          <h3 className="text-xl">{guide.title}</h3>
          <p className="mt-3 text-lg leading-relaxed whitespace-pre-line">{guide.intro}</p>
          {guide.sections.map(({ title, text }, i) => (
            <div key={i} className="mt-7">
              <h4 className="text-lg font-semibold">{title}</h4>
              <p className="mt-2 leading-relaxed whitespace-pre-line">{text}</p>
            </div>
          ))}
        </div>
        {guide.faq.length > 0 && (
          <>
            <h3 className="mt-10 mb-4 text-lg">{t.faq}</h3>
            <div {...language} className="border-t border-border">
              {guide.faq.map(({ question, answer }, i) => (
                <details key={i} className="group border-b border-border">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-medium underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
                    {question}
                    <span aria-hidden="true" className="text-2xl font-light group-open:rotate-45">+</span>
                  </summary>
                  <p className="pb-5 leading-relaxed whitespace-pre-line">{answer}</p>
                </details>
              ))}
            </div>
          </>
        )}
      </div>
      {guide.checklist.length > 0 && (
        <SharedChecklist key={`${auth.token}:${guide.checked.join(",")}`} auth={auth} t={t}
          checklist={guide.checklist} checked={guide.checked} lang={guide.lang}
          error={error} previewNote={previewNote} />
      )}
    </div>
  );
}
