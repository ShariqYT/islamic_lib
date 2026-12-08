import { cacheLife } from "next/cache";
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
async function index() {
  "use cache";
  cacheLife("hours");
  return sitemapIndexXml();
}

export async function GET() {
  return new Response(await index(), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
