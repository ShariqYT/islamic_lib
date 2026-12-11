import { defaultLocale, isLegacyLocale, localeDetails, locales, type Locale } from "@/lib/i18n/locales";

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

/**
 * The deployed origin, used when neither `AUTH_URL` nor `NEXT_PUBLIC_SITE_URL` is
 * set. A production build that silently fell back to `localhost:3000` would
 * advertise a sitemap of unreachable URLs and canonicals pointing at a machine
 * that is not the site — both rejected outright by the consoles. Locally the
 * fallback stays localhost so previews, e2e and tests keep working.
 *
 * Read per call, not at module load: a preview deployment must advertise itself.
 */
function deployedOrigin(): string {
  const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return vercelHost ? `https://${vercelHost}` : "https://islamiclib.vercel.app";
}

export function resolveSiteUrl(): string {
  const candidates = [process.env.AUTH_URL?.trim(), process.env.NEXT_PUBLIC_SITE_URL?.trim(), process.env.NODE_ENV === "production" ? deployedOrigin() : LOCAL_ORIGIN];
  for (const value of candidates) {
    if (!value) continue;
    try {
      const url = new URL(value);
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) continue;
      if (process.env.NODE_ENV === "production" && ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"].includes(url.hostname.toLowerCase())) continue;
      return url.origin;
    } catch { /* Try the next configured origin. */ }
  }
  return process.env.NODE_ENV === "production" ? "https://islamiclib.vercel.app" : LOCAL_ORIGIN;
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
  const stripped = stripLocale(path).replace(/\/+$/, "") || "/";
  return privatePathPrefixes.some((prefix) => {
    const base = prefix.replace(/\/+$/, "");
    return stripped === base || stripped.startsWith(`${base}/`);
  });
}

/** `/ur/explore` → `/explore`; leaves non-locale paths untouched. */
export function stripLocale(path: string): string {
  const [first, ...rest] = path.split("/").filter(Boolean);
  if (first && isLegacyLocale(first)) return `/${rest.join("/")}`;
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

/** The sitemap index, served at /sitemap-index.xml and rewritten to /sitemap.xml. */
export function sitemapIndexXml(base = resolveSiteUrl()): string {
  // Do not claim the index changed daily when no reliable modification time exists.
  const entries = sitemapGroups
    .map((group) => `  <sitemap>\n    <loc>${base}/sitemap/${group}.xml</loc>\n  </sitemap>`)
    .join("\n");
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    "</sitemapindex>",
    "",
  ].join("\n");
}

/** Absolute URL of each child sitemap, for robots.txt and llms.txt. */
export function sitemapUrls(base = resolveSiteUrl()): string[] {
  return sitemapGroups.map((group) => `${base}/sitemap/${group}.xml`);
}

/** BCP-47 tags used for `hreflang`, plus the `x-default` fallback. */
export function hreflangFor(locale: Locale): string {
  return localeDetails[locale].ogLocale.replace("_", "-");
}

/** The single public English URL; old localized URLs redirect to it. */
export function localizedUrl(path: string, _locale: Locale, base = resolveSiteUrl()): string {
  return new URL(absoluteUrl(path, base)).toString();
}

/**
 * Language alternates for the root layout's static `metadata`.
 *
 * The layout cannot read the request, so this is the site root's set only.
 * Every page adds its own path-specific set with `languageAlternates` in its
 * `generateMetadata`, because the canonical URL of a page under `app/(site)` is
 * its clean public path.
 */
export function siteLanguageAlternates(path = "/"): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const locale of locales) languages[hreflangFor(locale)] = localizedUrl(path, locale);
  languages["x-default"] = localizedUrl(path, defaultLocale);
  return languages;
}

/** Public paths do not carry an interface language. */
export function localizedPath(path: string, locale: Locale): string {
  void locale;
  return path;
}

/** Canonical English URL and default alternate. */
export function languageAlternates(path: string, locale: Locale = defaultLocale, base = resolveSiteUrl()) {
  const languages: Record<string, string> = {};
  for (const item of locales) languages[hreflangFor(item)] = localizedUrl(path, item, base);
  languages["x-default"] = localizedUrl(path, defaultLocale, base);
  return { canonical: localizedPath(path, locale), languages };
}

/** Sitemap alternates for a path: every language plus `x-default`. */
export function sitemapAlternates(path: string, base = resolveSiteUrl()) {
  const languages: Record<string, string> = {};
  for (const locale of locales) languages[hreflangFor(locale)] = localizedUrl(path, locale, base);
  languages["x-default"] = localizedUrl(path, defaultLocale, base);
  return { languages };
}

/**
 * Metadata block for one page: the English canonical path and social preview.
 *
 * Pages call `pageMetadata({ path, title, description })` and spread the result,
 * so the canonical, the alternates and the social preview are never edited
 * independently.
 */
export function pageMetadata(input: {
  path: string;
  /** The language this response is in — makes the canonical self-referencing. */
  locale?: Locale;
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
    alternates: {
      ...languageAlternates(input.path, input.locale ?? defaultLocale),
      types: { "application/rss+xml": "/rss.xml" },
    },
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
