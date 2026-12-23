import type { GalleryItem } from "@/components/area/DeliveryGallery";
import type { AreaMessages } from "@/i18n/area";
import { fill, money } from "./format";
import type { DeliveryView, RateView } from "./state";
import { fileUrl } from "./storage";

export function lockMessage(
  d: DeliveryView,
  t: AreaMessages,
  rates: RateView[],
  currency: string,
  locale: string
): string {
  if (d.lockRate?.state === "review") return t.files.lockedReview;
  if (d.rule.kind === "rate" && d.lockRate) {
    return fill(t.files.lockedByRate, {
      rate: d.lockRate.label || fill(t.pay.rateN, { n: rates.indexOf(d.lockRate) + 1, total: rates.length }),
      amount: d.lockRate.payable ? money(d.lockRate.amount, currency, locale) : "—",
    });
  }
  if (d.rule.kind === "all") return t.files.lockedByAll;
  return t.files.lockedManual;
}

/** Solo il server vede i riferimenti nell’archivio. Il video viene richiesto a /play al tocco. */
export async function prepareDelivery(d: DeliveryView) {
  const canDownload = d.unlocked && !d.expired;
  const media: GalleryItem[] = [];
  const files: { id: string; name: string; size: number }[] = [];
  const sign = (key: string) => fileUrl(key, { expires: 2 * 3600, stable: true });
  for (const item of d.expired ? [] : d.items) {
    const v = item.variants;
    const isVideo = item.kind === "video";
    const viewRef = canDownload ? (v.web ?? v.preview ?? (isVideo ? v.full : undefined)) : v.preview;
    const thumbRef = canDownload ? v.thumb : (v.lthumb ?? v.preview);
    if (item.kind !== "file" && thumbRef && viewRef) {
      const [thumb, view] = await Promise.all([sign(thumbRef.key), isVideo ? "" : sign(viewRef.key)]);
      media.push({
        id: item.id, name: item.name, kind: item.kind, thumb, view,
        hasWeb: Boolean(v.web), hasFull: Boolean(v.full),
      });
    } else if (canDownload) {
      files.push({ id: item.id, name: item.name, size: (v.full ?? v.web)?.size ?? 0 });
    }
  }
  const zips = canDownload ? [...d.zips]
    .sort((a, b) => a.variant === b.variant ? a.part - b.part : a.variant === "web" ? -1 : 1)
    .map(({ variant, part, parts, size }) => ({ variant, part, parts, size })) : [];

  return { id: d.id, title: d.title, note: d.note, expiresAt: d.expiresAt, expired: d.expired,
    link: canDownload ? d.link : undefined, canDownload, media, files, zips };
}

export type PreparedDelivery = Awaited<ReturnType<typeof prepareDelivery>>;
