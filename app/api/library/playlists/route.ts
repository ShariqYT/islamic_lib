import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { createPlaylist, listPlaylists } from "@/lib/library/service";
import { createPlaylistSchema, libraryPageSchema, objectIdSchema } from "@/lib/validation/library";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

export async function GET(request: Request) {
  try {
    const user = await requirePermission("library:manage-own", request);
    const query = libraryPageSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
    if (!query.success) return Response.json({ error: "Invalid pagination." }, { status: 400 });
    const trackParam = new URL(request.url).searchParams.get("trackId");
    const trackId = trackParam === null ? undefined : objectIdSchema.safeParse(trackParam);
    if (trackId && !trackId.success) return Response.json({ error: "Invalid track identifier." }, { status: 400 });
    return Response.json(await listPlaylists(user.id, query.data.page, query.data.limit, trackId?.data), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load your playlists.");
  }
}

export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const body = createPlaylistSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return Response.json({ error: "Check the playlist details.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    }
    const playlist = await createPlaylist(user.id, body.data);
    return Response.json({ playlist }, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not create this playlist.");
  }
}
