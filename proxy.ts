import { NextResponse, type NextRequest } from "next/server";
import { isLegacyLocale } from "@/lib/i18n/locales";
import { isPrivatePath } from "@/lib/seo/site";

/** Serve the English interface and redirect previously shared localized links to their clean paths. */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const [, first] = pathname.split("/");

  // Machine-readable endpoints are not localized and must keep a stable URL.
  if (pathname === "/llms.txt" || pathname === "/llms-full.txt" || pathname === "/rss.xml") {
    return NextResponse.next();
  }

  if (isLegacyLocale(first)) {
    const rest = pathname.slice(first.length + 1) || "/";
    const response = NextResponse.redirect(new URL(`${rest}${search}`, request.url));
    if (isPrivatePath(rest)) response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }

  const requested = request.nextUrl.searchParams.get("lang");
  if (requested !== null) {
    // Old interface-language query parameters have no effect; keep one clean URL.
    const url = request.nextUrl.clone();
    url.searchParams.delete("lang");
    const response = NextResponse.redirect(url);
    response.headers.set("X-Robots-Tag", "noindex");
    return response;
  }

  const response = NextResponse.next();
  // Keep private pages out of search indexes, including legacy redirects.
  if (isPrivatePath(pathname)) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  // Ordinary clean pages do not need proxy execution. Private-path noindex
  // headers are supplied by next.config.ts. Keep legacy locale redirects and
  // the old lang query cleanup, excluding the same non-page paths as before.
  matcher: [
    "/:locale(en|hi|bn|ur|ar|id|tr|fr|es|zh)/:path*",
    { source: "/((?!api|_next|\\.well-known|.*\\..*).*)", has: [{ type: "query", key: "lang" }] },
  ],
};
