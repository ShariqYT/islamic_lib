import type { NextConfig } from "next";

/**
 * Content-Security-Policy for the website.
 *
 * `'unsafe-inline'` is required for Next.js's bootstrap script and the small
 * first-paint theme/performance scripts. Development additionally permits
 * `unsafe-eval` for React debugging; production never does. Everything else is restricted to the
 * app's own origin and required service origins, including R2 for direct uploads.
 */
function contentSecurityPolicy() {
  const configuredStorageOrigins = [process.env.R2_ENDPOINT, process.env.R2_PUBLIC_BASE_URL].flatMap((value) => {
    if (!value) return [];
    try { const url = new URL(value); return url.protocol === "https:" ? [url.origin] : []; } catch { return []; }
  });
  const directives = [
    "default-src 'self'",
    process.env.NODE_ENV === "development"
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
      : "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' https://cdn.jsdelivr.net https://*.r2.cloudflarestorage.com ${configuredStorageOrigins.join(" ")}`.trim(),
    "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ];
  if (process.env.NODE_ENV === "development") directives.push("worker-src 'self' blob:");
  else directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

const nextConfig: NextConfig = {
  // Vercel Hobby charges every image transformation and every cache write.
  // The app ships fixed-size artwork, pre-rendered icons and SVG covers, so
  // on-the-fly optimisation buys nothing — serve the source bytes instead.
  images: { unoptimized: true },
  // Prerender with more workers and keep the icon barrel tree-shaken so a page
  // bundles only the lucide glyphs it draws (smaller CDN transfer per route).
  experimental: {
    cpus: 8,
    optimizePackageImports: ["lucide-react"],
  },
  // Allow the browser preview to receive development assets and hot updates.
  allowedDevOrigins: ["*.e2b.app"],
  cacheComponents: true,
  partialPrefetching: true,
  // Generate static pages in parallel: the default is cores - 1 (1 worker on a 2-core
  // machine), which turns a large prerender into a long serial build.
  // The Qur'an pages read their text from the quran-json package at runtime. Keys are picomatch globs,
  // so the brackets of dynamic segments are escaped to match literally.
  outputFileTracingIncludes: {
    "/quran": ["./node_modules/quran-json/dist/chapters/en/**/*.json"],
    // The Qur'an child sitemap reads the same index at request time. Trace it
    // into the metadata route's serverless bundle as well as the page bundles.
    "/sitemap/\\[__metadata_id__\\]": ["./node_modules/quran-json/dist/chapters/en/index.json"],
    "/llms-full.txt": ["./node_modules/quran-json/dist/chapters/en/index.json"],
    "/quran/\\[surah\\]": ["./node_modules/quran-json/dist/chapters/en/**/*.json"],
    "/reminders": ["./node_modules/quran-json/dist/chapters/en/**/*.json"],
    "/api/quran/chapters/\\[surah\\]": ["./node_modules/quran-json/dist/chapters/**/*.json"],
  },
  /**
   * The conventional sitemap address. `app/sitemap.ts` publishes one sitemap per
   * content group through `generateSitemaps`, and Next.js generates no index for
   * them — while a Route Handler at `/sitemap.xml` conflicts with the route the
   * metadata file already occupies. Serving the index at `/sitemap-index.xml` and
   * rewriting `/sitemap.xml` to it gives Google Search Console and Bing Webmaster
   * Tools the single URL they expect, without the conflict.
   */
  async rewrites() {
    return [{ source: "/sitemap.xml", destination: "/sitemap-index.xml" }];
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        ...(process.env.NODE_ENV !== "development" ? [{ key: "X-Frame-Options", value: "DENY" }] : []),
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // Nothing in the app needs to be embedded by another site, and no
        // part of it needs a cross-origin opener or a shared array buffer.
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Content-Security-Policy", value: contentSecurityPolicy() },
        // Geolocation stays limited to this site so the reminders page can work out local prayer times.
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), browsing-topics=()" },
        ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
      ],
    }, {
      // Private endpoints should not be indexed; the marketing pages stay
      // crawlable, so this is scoped to the account and API surfaces. The list
      // matches `privatePathPrefixes` in lib/seo/site.ts (asserted by a test), and
      // the proxy also handles redirects from old localized paths.
      source:
        "/(api|admin|account|settings|profile|library|history|notifications|upload|my-submissions|creator|recommendations|login|register|forgot-password|reset-password|verify-email|email|copyright/report|feedback/report|offline)/:path*",
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    },
    // Permit indexing of published artwork only; the general /api noindex rule
    // continues to protect every other API. The route itself checks publication.
    {
      source: "/api/catalog/tracks/:slug/artwork",
      headers: [{ key: "X-Robots-Tag", value: "all" }],
    },
    // These endpoints return published public catalog data only. Anonymous
    // cross-origin GETs let app previews browse without exposing cookies or
    // opening authenticated media/account endpoints to cross-origin scripts.
    ...["/api/catalog/tracks", "/api/catalog/tracks/:slug/lyrics", "/api/catalog/trending", "/api/catalog/new-releases", "/api/catalog/autoplay", "/api/catalog/detail/:path*", "/api/catalog/public-playlists/:path*"].map((source) => ({
      source,
      headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
    })), {
      source: "/sw.js",
      headers: [
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
      ],
    }];
  },
};

export default nextConfig;
