import { listNewReleases } from "@/lib/catalog/service";

const cacheHeaders = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

/**
 * Public new-releases feed — the HTTP counterpart of the `/new-releases`
 * page's server-side query, consumed by the desktop app. Returns the same
 * pagination envelope as the search API.
 */
export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const pageParam = Number(searchParams.get("page") ?? "1");
  const limitParam = Number(searchParams.get("limit") ?? "24");
  const page = Number.isFinite(pageParam) ? Math.max(1, Math.min(10_000, Math.floor(pageParam))) : 1;
  const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(50, Math.floor(limitParam))) : 24;
  try {
    const result = await listNewReleases(page, limit);
    return Response.json(result, { headers: cacheHeaders });
  } catch {
    return Response.json(
      { error: "The catalog is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
