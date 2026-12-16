import { hisnResponseSchema } from "@/lib/worship/hisn";
import index from "@/lib/worship/hisn-index.json";

/**
 * Hisn al-Muslim chapter proxy.
 *
 * The upstream collection is fixed and public, so the response is cached at the
 * edge for a day and revalidated in the background: a visitor no longer
 * triggers an upstream fetch (and a billed function invocation) on every open.
 * `?format=json` is not needed — the body is always JSON.
 */
const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
  "Access-Control-Allow-Origin": "*",
};

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,3}$/.test(id) || !index.some((chapter) => chapter.id === Number(id))) {
    return Response.json({ error: "Unknown chapter." }, { status: 404, headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" } });
  }
  try {
    // Fixed public provider, no user-supplied URL, no permanent local mirror.
    const response = await fetch(`https://www.hisnmuslim.com/api/en/${Number(id)}.json`, {
      signal: AbortSignal.timeout(10000),
      // Cached for 24 h so repeat views never leave the edge.
      next: { revalidate: 86400 },
    });
    if (!response.ok) throw new Error("Source unavailable");
    const text = await response.text();
    if (text.length > 1_000_000) throw new Error("Source too large");
    const result = hisnResponseSchema.parse(JSON.parse(text.replace(/^\uFEFF/, "")));
    return Response.json({ entries: Object.values(result).flat() }, { headers: CACHE_HEADERS });
  } catch {
    return Response.json(
      { error: "The external Hisn al-Muslim collection is temporarily unavailable. Retry or open the original source." },
      { status: 502, headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" } },
    );
  }
}
