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
  // Pages only: API routes, Next.js internals, metadata files and anything with a file extension pass through.
  matcher: ["/((?!api|_next|\\.well-known|.*\\..*).*)"],
};
