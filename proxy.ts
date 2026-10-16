import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale, localeCookie } from "@/lib/i18n/locales";

/**
 * Interface language without changing URLs: every page lives under app/[lang], and this proxy rewrites
 * /explore to /ur/explore (for example) from the visitor's language cookie. Visiting /ur or /ar/explore
 * switches the language and redirects to the clean URL, so shareable links can carry a language.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const [, first] = pathname.split("/");

  if (isLocale(first)) {
    const rest = pathname.slice(first.length + 1) || "/";
    const response = NextResponse.redirect(new URL(`${rest}${search}`, request.url));
    response.cookies.set(localeCookie, first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return response;
  }

  const cookie = request.cookies.get(localeCookie)?.value;
  const locale = isLocale(cookie) ? cookie : defaultLocale;
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Pages only: API routes, Next.js internals, metadata files and anything with a file extension pass through.
  matcher: ["/((?!api|_next|\\.well-known|.*\\..*).*)"],
};
