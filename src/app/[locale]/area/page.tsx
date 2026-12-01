import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buttonPrimary, inputClass } from "@/components/area/api";
import { isLocale } from "@/i18n";
import { getAreaMessages } from "@/i18n/area";
import { getAreaPrivacy } from "@/i18n/area/privacy";
import { isToken, jobFromToken } from "@/lib/area/auth";
import { areaEnabled } from "@/lib/area/db";

/**
 * Ingresso dell'area clienti per chi arriva senza il link: si incolla il link
 * (o il solo codice) e si apre la pagina del lavoro.
 */

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = getAreaMessages(locale);
  return { title: t.entry.title, robots: { index: false, follow: false }, alternates: {} };
}

export default async function AreaEntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale) || !areaEnabled()) notFound();
  const { error } = await searchParams;
  const t = getAreaMessages(locale);

  async function open(formData: FormData) {
    "use server";
    // Va bene sia il link intero sia il solo codice finale.
    const pasted = String(formData.get("code") ?? "").trim();
    const token = pasted.split(/[?#]/)[0].replace(/\/+$/, "").split("/").pop() ?? "";
    if (!isToken(token) || !(await jobFromToken(token))) redirect(`/${locale}/area?error=1`);
    redirect(`/${locale}/area/${token}`);
  }

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center px-5 py-24 md:py-32">
      <p className="eyebrow">Mauro Toncelli</p>
      <h1 className="mt-2 text-3xl md:text-4xl">{t.entry.title}</h1>
      <p className="mt-4 text-muted">{t.entry.intro}</p>

      <form action={open} className="mt-8 flex flex-col gap-4">
        <label className="flex flex-col gap-2">
          <span className="text-[13px] font-medium tracking-[0.1em] uppercase">{t.entry.label}</span>
          <input type="text" name="code" required autoComplete="off" dir="ltr" className={inputClass} />
        </label>
        {error && <p className="text-sm text-red-600 dark:text-red-400">{t.entry.error}</p>}
        <button type="submit" className={`${buttonPrimary} mt-2`}>
          {t.entry.submit}
        </button>
      </form>
      <p className="mt-10 text-sm text-muted">
        <Link href={`/${locale}/area/privacy`} className="underline underline-offset-4 hover:text-foreground">
          {getAreaPrivacy(locale).linkLabel}
        </Link>
      </p>
    </div>
  );
}
