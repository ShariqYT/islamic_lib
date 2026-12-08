import { defaultLocale, localeDetails, locales, type Locale } from "@/lib/i18n/locales";

/**
 * Canonical origin and the one place every crawler-facing surface reads it from.
 *
 * `AUTH_URL` is the address Auth.js already signs callback links with, so the
 * sitemap, robots, RSS, JSON-LD, canonicals and hreflang links reuse it instead
 * of introducing a second, drifty setting. It is read at request/build time —
 * never inlined into the client bundle — so a preview deployment advertises its
 * own origin rather than the production one.
 */
const LOCAL_ORIGIN = "http://localhost:3000";

export function resolveSiteUrl(): string {
  const raw = process.env.AUTH_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim() || LOCAL_ORIGIN;
  try {
    return new URL(raw).origin;
  } catch {
    return LOCAL_ORIGIN;
  }
}

/** Absolute URL for a site-relative path. Keeps one spelling of every canonical. */
export function absoluteUrl(path = "/", base = resolveSiteUrl()): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base.replace(/\/$/, "")}${normalized === "/" ? "" : normalized}`;
}

/**
 * Public paths that are safe to advertise to crawlers: no account surfaces, no
 * admin, no single-use token pages. The sitemap, robots.txt and llms.txt all
 * derive from this list so they can never disagree.
 */
export const publicPaths = [
  "/",
  "/explore",
  "/playlists",
  "/creators",
  "/quran",
  "/stations",
  "/new-releases",
  "/trending",
  "/search",
  "/reminders",
  "/prayer-guide",
  "/dua",
  "/ramadan",
  "/app",
  "/about",
  "/feedback",
  "/privacy",
  "/terms",
  "/copyright",
] as const;

export type PublicPath = (typeof publicPaths)[number];

/**
 * Prefixes that must never appear in a crawler index. Shared by robots.txt (as
 * Disallow rules) and by the metadata helpers that mark an account page
 * `noindex`, so a new private route is added in one place.
 */
export const privatePathPrefixes = [
  "/api",
  "/admin",
  "/account",
  "/settings",
  "/profile",
  "/library",
  "/history",
  "/notifications",
  "/upload",
  "/my-submissions",
  "/creator",
  "/recommendations",
  "/feedback/report",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/email/",
  "/copyright/report",
  "/offline",
] as const;

export function isPrivatePath(path: string): boolean {
  const stripped = stripLocale(path);
  return privatePathPrefixes.some((prefix) => stripped === prefix || stripped.startsWith(`${prefix}/`));
}

/** `/ur/explore` → `/explore`; leaves non-locale paths untouched. */
export function stripLocale(path: string): string {
  const [first, ...rest] = path.split("/").filter(Boolean);
  if (first && (locales as readonly string[]).includes(first)) return `/${rest.join("/")}`;
  return path.startsWith("/") ? path : `/${path}`;
}

/**
 * Sitemap groups. `app/sitemap.ts` exposes one child sitemap per group at
 * `/sitemap/<group>.xml` through `generateSitemaps`; robots.txt advertises the
 * same list, so the two can never drift apart.
 *
 * Next.js does not generate a sitemap index for `generateSitemaps` files, and a
 * Route Handler at `/sitemap.xml` would conflict with the `sitemap.ts` metadata
 * route, so robots.txt lists each child sitemap directly (Google reads every
 * `Sitemap:` line).
 */
export const sitemapGroups = ["pages", "artists", "albums", "tracks", "playlists", "creators", "quran"] as const;
export type SitemapGroup = (typeof sitemapGroups)[number];

/** Absolute URL of each child sitemap, for robots.txt and llms.txt. */
export function sitemapUrls(base = resolveSiteUrl()): string[] {
  return sitemapGroups.map((group) => `${base}/sitemap/${group}.xml`);
}

/** BCP-47 tags used for `hreflang`, plus the `x-default` fallback. */
export function hreflangFor(locale: Locale): string {
  return localeDetails[locale].ogLocale.replace("_", "-");
}

/**
 * The site serves one URL per language through a cookie, so there is exactly one
 * canonical URL per path and language alternates are expressed with `?lang=`.
 * `proxy.ts` honours that query parameter (it is also what the language switcher
 * links to), which keeps every alternate resolvable by a crawler that never
 * sends cookies.
 */
export function localizedUrl(path: string, locale: Locale, base = resolveSiteUrl()): string {
  const url = new URL(absoluteUrl(path, base));
  if (locale !== defaultLocale) url.searchParams.set("lang", locale);
  return url.toString();
}

/**
 * Language alternates for the root layout's static `metadata`.
 *
 * The layout cannot read the request, so this is the site root's set only.
 * Every page adds its own path-specific set with `languageAlternates` in its
 * `generateMetadata`, because the canonical URL of a page under `app/[lang]` is
 * the clean, locale-free path the proxy rewrites to.
 */
export function siteLanguageAlternates(path = "/"): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const locale of locales) languages[hreflangFor(locale)] = localizedUrl(path, locale);
  languages["x-default"] = localizedUrl(path, defaultLocale);
  return languages;
}

/** `alternates` block for `generateMetadata`: canonical + every language alternate. */
export function languageAlternates(path: string, base = resolveSiteUrl()) {
  const languages: Record<string, string> = {};
  for (const locale of locales) languages[hreflangFor(locale)] = localizedUrl(path, locale, base);
  languages["x-default"] = localizedUrl(path, defaultLocale, base);
  return { canonical: path, languages };
}

/**
 * Metadata block for one page: canonical path, `hreflang` set for all ten
 * languages, and the Open Graph/Twitter copy that should follow it.
 *
 * Pages call `pageMetadata({ path, title, description })` and spread the result,
 * so the canonical, the alternates and the social preview are never edited
 * independently.
 */
export function pageMetadata(input: {
  path: string;
  title: string;
  description: string;
  /**
   * `null` keeps the route's own `opengraph-image.tsx` card: an explicit
   * `images` value overrides the file convention, so passing the branded default
   * on a page that renders its own card would replace a bespoke preview with the
   * generic one.
   */
  image?: { url: string; width?: number; height?: number; alt?: string } | null;
}) {
  const image = input.image === null ? null : (input.image ?? {
    url: "/brand/islamiclib-opengraph.png",
    width: 1200,
    height: 630,
    alt: "IslamicLib — a considered home for devotional recordings.",
  });
  return {
    title: input.title,
    description: input.description,
    // `alternates` replaces the parent's object rather than merging, so the feed
    // link has to be repeated here or pages lose their RSS discovery tag.
    alternates: { ...languageAlternates(input.path), types: { "application/rss+xml": "/rss.xml" } },
    openGraph: {
      type: "website" as const,
      siteName: "IslamicLib",
      title: input.title,
      description: input.description,
      url: input.path,
      ...(image ? { images: [image] } : {}),
    },
    twitter: {
      card: "summary_large_image" as const,
      title: input.title,
      description: input.description,
      ...(image ? { images: [{ url: image.url, alt: image.alt }] } : {}),
    },
  };
}

/** Open Graph locale alternate list (`en_US` style) for a page. */
export function openGraphLocales(locale: Locale) {
  return {
    locale: localeDetails[locale].ogLocale,
    alternateLocale: locales.filter((item) => item !== locale).map((item) => localeDetails[item].ogLocale),
  };
}

/** Sitemap alternates for a path: every language plus `x-default`. */
export function sitemapAlternates(path: string, base = resolveSiteUrl()) {
  const languages: Record<string, string> = {};
  for (const locale of locales) languages[hreflangFor(locale)] = localizedUrl(path, locale, base);
  languages["x-default"] = localizedUrl(path, defaultLocale, base);
  return { languages };
}
