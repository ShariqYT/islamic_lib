import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale, localeCookie } from "@/lib/i18n/locales";
import { isPrivatePath } from "@/lib/seo/site";

/**
 * Interface language without changing URLs: every page lives under app/[lang], and this proxy rewrites
 * /explore to /ur/explore (for example) from the visitor's language cookie. Visiting /ur or /ar/explore
 * switches the language, saves it and redirects to the clean URL, so shareable links can carry a language.
 *
 * `?lang=<code>` is the machine-readable equivalent, and it is what the `hreflang`
 * alternates point at (see `lib/seo/site.ts`): a crawler never sends our language
 * cookie, so without it every alternate would render English. The clean path is
 * therefore the canonical URL and `?lang=` only selects the language, which keeps
 * one canonical per page instead of ten near-duplicate URLs.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const [, first] = pathname.split("/");

  // Machine-readable endpoints are not localized and must keep a stable URL.
  if (pathname === "/llms.txt" || pathname === "/llms-full.txt" || pathname === "/rss.xml") {
    return NextResponse.next();
  }

  if (isLocale(first)) {
    const rest = pathname.slice(first.length + 1) || "/";
    const response = NextResponse.redirect(new URL(`${rest}${search}`, request.url));
    response.cookies.set(localeCookie, first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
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

  const cookie = request.cookies.get(localeCookie)?.value;
  const locale = requested && isLocale(requested) ? requested : isLocale(cookie) ? cookie : defaultLocale;
  const url = request.nextUrl.clone();
  // The locale is consumed here, so it is removed from the URL the page sees.
  url.searchParams.delete("lang");
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  const response = NextResponse.rewrite(url);
  // The proxy rewrites /library to /ur/library, so the Next.js header rule (which
  // matches the public path only) never fires. Mirror it here from the same list.
  if (isPrivatePath(pathname)) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  // Pages only: API routes, Next.js internals, metadata files and anything with a file extension pass through.
  matcher: ["/((?!api|_next|\\.well-known|.*\\..*).*)"],
};
