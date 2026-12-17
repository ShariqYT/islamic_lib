import { cacheLife, cacheTag, io } from "next/cache";
import { llmsFullTxt } from "@/lib/seo/llms";

/**
 * /llms-full.txt — the llms.txt map plus the published catalogue and all 114
 * surah URLs, so an answer engine can cite a recording or a surah without
 * crawling the JSON API.
 *
 * The catalogue is read inside a `use cache` helper: the page-level Mongo call
 * would otherwise make this handler dynamic on every request.
 */
async function content() {
  "use cache";
  cacheLife("hours");
  cacheTag("seo-llms", "catalog");
  return llmsFullTxt();
}

export async function GET() {
  // Do not prerender a database-dependent catalogue during deployment.
  await io();
  return new Response(await content(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=21600, stale-while-revalidate=86400",
    },
  });
}
