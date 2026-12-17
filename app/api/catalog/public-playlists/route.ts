import { apiErrorResponse } from "@/lib/api/errors";
import { listPublicPlaylists } from "@/lib/library/service";
import { publicPlaylistSearchSchema } from "@/lib/validation/library";

const cacheHeaders = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

/**
 * Public community playlists — the HTTP counterpart of the `/playlists`
 * page's server-side query, consumed by the desktop app. Returns the same
 * pagination envelope as the search API.
 */
export async function GET(request: Request) {
  const query = publicPlaylistSearchSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
  if (!query.success) return Response.json({ error: "Invalid pagination." }, { status: 400 });
  try {
    const result = await listPublicPlaylists(query.data.page, query.data.limit, query.data.q);
    return Response.json(result, { headers: cacheHeaders });
  } catch (error) {
    return apiErrorResponse(error, "Could not load public playlists.");
  }
}
