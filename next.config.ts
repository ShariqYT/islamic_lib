import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow the browser preview to receive development assets and hot updates.
  allowedDevOrigins: ["*.e2b.app"],
  cacheComponents: true,
  partialPrefetching: true,
  // Generate static pages in parallel: the default is cores - 1 (1 worker on a 2-core
  // machine), which turns a large multi-locale prerender into a long serial build.
  experimental: {
    cpus: 8,
  },
  // The Qur'an pages read their text from the quran-json package at runtime. Keys are picomatch globs,
  // so the brackets of dynamic segments are escaped to match literally.
  outputFileTracingIncludes: {
    "/quran": ["./node_modules/quran-json/dist/chapters/en/**/*.json"],
    "/quran/\\[surah\\]": ["./node_modules/quran-json/dist/chapters/en/**/*.json"],
    "/reminders": ["./node_modules/quran-json/dist/chapters/en/**/*.json"],
    "/api/quran/chapters/\\[surah\\]": ["./node_modules/quran-json/dist/chapters/**/*.json"],
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        ...(process.env.NODE_ENV !== "development" ? [{ key: "X-Frame-Options", value: "DENY" }] : []),
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // Geolocation stays limited to this site so the reminders page can work out local prayer times.
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), browsing-topics=()" },
        ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
      ],
    }, {
      source: "/sw.js",
      headers: [
        { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
      ],
    }];
  },
  // Sentry DSNs are public ingestion identifiers. Expose only this public key
  // to the browser so one SENTRY_DSN setting enables client and server capture.
  env: { NEXT_PUBLIC_SENTRY_DSN: process.env.SENTRY_DSN ?? "" },
};

export default nextConfig;
