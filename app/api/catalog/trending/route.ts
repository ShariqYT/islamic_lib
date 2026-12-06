import { listTrendingTracks } from "@/lib/catalog/service";

const cacheHeaders = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

/**
 * Public trending chart for the last 30 days — the HTTP counterpart of the
 * `/trending` page's server-side query, consumed by the desktop and Android
 * apps. Returns the same pagination envelope as the search API.
 */
export async function GET(request: Request) {
  const requested = Number(new URL(request.url).searchParams.get("limit") ?? "24");
  const limit = Number.isFinite(requested) ? Math.max(1, Math.min(50, Math.floor(requested))) : 24;
  try {
    const items = await listTrendingTracks(limit, 30);
    return Response.json(
      { items, page: 1, limit, total: items.length, pages: 1 },
      { headers: cacheHeaders },
    );
  } catch {
    return Response.json(
      { error: "The catalog is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
