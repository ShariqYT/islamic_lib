import { io } from "next/cache";
import { cachedSitemapShardIds } from "@/lib/seo/sitemap-shards";
import { sitemapIndexXml } from "@/lib/seo/site";

/**
 * `/sitemap-index.xml` — the sitemap index.
 *
 * `app/sitemap.ts` uses `generateSitemaps`, which only emits the child files
 * (`/sitemap/<group>.xml`); Next.js generates no index for them. A Route Handler
 * cannot live at `/sitemap.xml` because that collides with the `sitemap.ts`
 * metadata route, so the index is served here and `next.config.ts` rewrites the
 * conventional `/sitemap.xml` to it — Google Search Console and Bing Webmaster
 * Tools both accept `/sitemap.xml` as a sitemap index URL, and a user only has to
 * submit one address.
 */
export async function GET() {
  // Count the public candidates on demand rather than connecting at build time.
  // On database failure return 503, never a misleading incomplete index.
  await io();
  let groups: string[];
  try { groups = await cachedSitemapShardIds(); }
  catch { return new Response("Sitemap temporarily unavailable.", { status: 503, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } }); }
  return new Response(sitemapIndexXml(undefined, groups), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=240, stale-while-revalidate=60",
    },
  });
}
