/** Chi sta guardando la pagina: il codice del link e, per Mauro, la firma di anteprima. */
export type AreaAuth = { token: string; preview?: string; locale: string };

export async function areaPost<T = Record<string, unknown>>(
  auth: AreaAuth,
  action: "transfer" | "note" | "download" | "pay" | "play" | "quote" | "contract" | "webpath" | "guide" | "feedback",
  body: Record<string, unknown>
): Promise<T> {
  const res = await fetch(`/api/area/c/${auth.token}/${action}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, preview: auth.preview, locale: auth.locale }),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `http-${res.status}`);
  return data;
}

/** Chiede l'indirizzo temporaneo di un file e fa partire il download. */
export async function startDownload(auth: AreaAuth, body: Record<string, unknown>): Promise<void> {
  const { url } = await areaPost<{ url: string }>(auth, "download", body);
  const a = document.createElement("a");
  a.href = url;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export const buttonPrimary =
  "border border-foreground bg-foreground px-6 py-3 text-[13px] font-medium tracking-[0.15em] uppercase text-background transition-colors hover:bg-transparent hover:text-foreground disabled:cursor-wait disabled:opacity-60";

export const buttonSecondary =
  "border border-foreground px-6 py-3 text-[13px] font-medium tracking-[0.15em] uppercase transition-colors hover:bg-foreground hover:text-background disabled:cursor-wait disabled:opacity-60";

export const inputClass =
  "w-full border border-border bg-background px-4 py-3 outline-none transition-colors focus:border-foreground";
