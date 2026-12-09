import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale, isLegacyLocale, localeCookie } from "@/lib/i18n/locales";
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
    response.cookies.set(localeCookie, defaultLocale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return response;
  }

  const requested = request.nextUrl.searchParams.get("lang");
  if (requested && !isLocale(requested)) {
    // Drop an invalid language rather than rendering an unlocalized page with a
    // misleading URL that a crawler would then index.
    const url = request.nextUrl.clone();
    url.searchParams.delete("lang");
    const response = NextResponse.redirect(url);
    response.headers.set("X-Robots-Tag", "noindex");
    return response;
  }

  const locale = defaultLocale;
  const url = request.nextUrl.clone();
  // The locale is consumed here, so it is removed from the URL the page sees.
  url.searchParams.delete("lang");
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  const response = NextResponse.rewrite(url);
  // The proxy rewrites /library to /en/library, so the Next.js header rule (which
  // matches the public path only) never fires. Mirror it here from the same list.
  if (isPrivatePath(pathname)) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  // Pages only: API routes, Next.js internals, metadata files and anything with a file extension pass through.
  matcher: ["/((?!api|_next|\\.well-known|.*\\..*).*)"],
};
