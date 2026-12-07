import { Types } from "mongoose";
import { apiErrorResponse } from "@/lib/api/errors";
import { getPublicPlaylist } from "@/lib/library/service";

const cacheHeaders = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

type RouteContext = { params: Promise<{ playlistId: string }> };

/** Public playlist detail for the community directory, consumed by the desktop app. */
export async function GET(_request: Request, context: RouteContext) {
  const { playlistId } = await context.params;
  if (!Types.ObjectId.isValid(playlistId)) {
    return Response.json({ error: "A valid playlist identifier is required." }, { status: 400 });
  }
  try {
    const playlist = await getPublicPlaylist(playlistId);
    if (!playlist) return Response.json({ error: "Playlist not found." }, { status: 404 });
    return Response.json({ playlist: { ...playlist, trackCount: playlist.tracks.length } }, { headers: cacheHeaders });
  } catch (error) {
    return apiErrorResponse(error, "Could not load this playlist.");
  }
}
