import { cacheLife, cacheTag, io } from "next/cache";
import { rssXml } from "@/lib/seo/rss";

/**
 * /rss.xml — newest published recordings.
 *
 * Cached in a `use cache` helper for the same reason as the sitemap: the
 * catalogue query would otherwise run on every request, and Cache Components
 * does not allow `export const revalidate` in a Route Handler.
 */
async function content() {
  "use cache";
  cacheLife("hours");
  cacheTag("seo-rss", "catalog");
  return rssXml();
}

export async function GET() {
  // Avoid opening a database connection while prerendering a deployment.
  await io();
  return new Response(await content(), {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
