import type { MetadataRoute } from "next";
import { privatePathPrefixes, resolveSiteUrl } from "@/lib/seo/site";

/**
 * robots.txt
 *
 * The allow list is the inverse of the shared `privatePathPrefixes`, so a route
 * that is added to the private list (and to `X-Robots-Tag` / per-page
 * `noindex`) is automatically disallowed here too — no third place to forget.
 *
 * AI crawlers are named explicitly rather than left to the wildcard: the whole
 * product is a public catalogue plus a Qur'an reader, so summarisation and
 * citation are welcome, while training-only crawlers that ignore attribution are
 * pointed at the same allow/deny split. `llms.txt` gives them the map.
 */
export default function robots(): MetadataRoute.Robots {
  const base = resolveSiteUrl();
  // Narrow exception: only published track artwork, not other catalog APIs.
  const allow = ["/", "/api/catalog/tracks/*/artwork$"];
  // Cover both the exact route and its descendants without blocking public
  // neighbours such as /creators when /creator is private.
  const disallow = privatePathPrefixes.flatMap((prefix) => {
    const base = prefix.replace(/\/+$/, "");
    return [`${base}$`, `${base}/`];
  });

  return {
    rules: [
      {
        userAgent: "*",
        allow,
        disallow,
      },
      {
        // Answer engines that respect attribution.
        userAgent: ["GPTBot", "ChatGPT-User", "OAI-SearchBot", "PerplexityBot", "ClaudeBot", "Claude-User", "Google-Extended", "Applebot-Extended", "Amazonbot"],
        allow: [...allow, "/llms.txt", "/llms-full.txt", "/rss.xml"],
        disallow,
      },
      {
        // Search engines read the sitemap index; keep it fast and complete.
        userAgent: ["Googlebot", "Bingbot"],
        allow,
        disallow,
      },
    ],
    // One address for both consoles: the index lists every content group, and
    // each child carries alternates for the English interface.
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
