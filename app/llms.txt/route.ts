import { cacheLife, cacheTag } from "next/cache";
import { llmsTxt } from "@/lib/seo/llms";

/**
 * /llms.txt — the llmstxt.org map, generated from the same route list, origin
 * and JSON-LD copy the rest of the site uses.
 *
 * Like `robots.txt` and `sitemap.xml`, this is a metadata Route Handler: with
 * Cache Components enabled it prerenders unless it touches uncached data, so the
 * content is built in a `use cache` helper with a `cacheLife` profile. That is
 * the documented replacement for `export const revalidate` (unsupported here).
 */
async function content() {
  "use cache";
  cacheLife("hours");
  cacheTag("seo-llms");
  return llmsTxt();
}

export async function GET() {
  return new Response(await content(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=21600, stale-while-revalidate=86400",
    },
  });
}
