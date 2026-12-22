import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { edition } from "@/data/editorial";
import { availabilityNotice } from "@/i18n/availability";
import { isLocale } from "@/i18n/config";

/**
 * - Permalink WordPress residui (?page_id= / ?attachment_id=) → /it senza query.
 * - Root `/` → /it (qui, non in next.config: altrimenti la query sopravvive al redirect).
 */
export function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const [, locale, section] = pathname.split("/");
  const preview = process.env.NODE_ENV === "development" && request.headers.get("sec-fetch-dest") === "iframe";
  const status = edition.availability;
  if (status?.mode === "maintenance" && isLocale(locale) && !preview &&
      !["area", "privato", "proof"].includes(section)) {
    const notice = availabilityNotice(status, locale).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    return new NextResponse(`<!doctype html><html lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}"><head>
      <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>Mauro Toncelli</title><style>body{margin:0;display:grid;place-items:center;min-height:100svh;background:#181818;color:#fff;font:20px/1.5 system-ui}main{max-width:34em;padding:2rem}h1{font-size:1em;text-transform:uppercase}</style>
      </head><body><main><h1>Mauro Toncelli</h1><p>${notice}</p></main></body></html>`, {
      status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "3600", "Cache-Control": "no-store" },
    });
  }
  const hasWpQuery =
    searchParams.has("page_id") || searchParams.has("attachment_id");

  if (hasWpQuery) {
    const url = request.nextUrl.clone();
    url.pathname = "/it";
    url.search = "";
    return NextResponse.redirect(url, 308);
  }

  if (pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/it";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/:locale(it|en|de|fr|es|zh|ru|ar)/:path*"],
};
