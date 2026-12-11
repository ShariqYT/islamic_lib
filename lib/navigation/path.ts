import { isLegacyLocale } from "@/lib/i18n/locales";

/** Normalize a visible or rewritten route to the URL path used by public navigation links. */
export function normalizeNavigationPath(value: string) {
  const path = value.split(/[?#]/u, 1)[0] || "/";
  const leadingSlash = path.startsWith("/") ? path : `/${path}`;
  const segments = leadingSlash.split("/");
  const withoutLocale = isLegacyLocale(segments[1]) ? `/${segments.slice(2).join("/")}` : leadingSlash;
  return withoutLocale.replace(/\/+$/u, "") || "/";
}

/** Match a route and its nested pages, including paths exposed through a locale rewrite. */
export function isNavigationPathActive(pathname: string, href: string) {
  const current = normalizeNavigationPath(pathname);
  const target = normalizeNavigationPath(href);
  if (target === "/") return current === "/";
  return current === target || current.startsWith(`${target}/`);
}
