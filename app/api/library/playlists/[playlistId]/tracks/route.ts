import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import {
  addPlaylistTrack,
  removePlaylistTrack,
  reorderPlaylistTracks,
} from "@/lib/library/service";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import {
  playlistIdSchema,
  playlistTrackOrderSchema,
  playlistTrackSchema,
} from "@/lib/validation/library";

type RouteContext = { params: Promise<{ playlistId: string }> };

async function validPlaylistId(context: RouteContext) {
  return playlistIdSchema.safeParse((await context.params).playlistId);
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const playlistId = await validPlaylistId(context);
    if (!playlistId.success) return Response.json({ error: "Invalid playlist identifier." }, { status: 400 });
    const body = playlistTrackSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "A valid track identifier is required." }, { status: 400 });
    const result = await addPlaylistTrack(user.id, playlistId.data, body.data.trackId);
    return Response.json(result, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not add this track.");
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const playlistId = await validPlaylistId(context);
    if (!playlistId.success) return Response.json({ error: "Invalid playlist identifier." }, { status: 400 });
    const body = playlistTrackSchema.safeParse({ trackId: new URL(request.url).searchParams.get("trackId") });
    if (!body.success) return Response.json({ error: "A valid track identifier is required." }, { status: 400 });
    await removePlaylistTrack(user.id, playlistId.data, body.data.trackId);
    return Response.json({ removed: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not remove this track.");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const playlistId = await validPlaylistId(context);
    if (!playlistId.success) return Response.json({ error: "Invalid playlist identifier." }, { status: 400 });
    const body = playlistTrackOrderSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return Response.json({ error: "Provide a unique list of track identifiers.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    }
    const result = await reorderPlaylistTracks(user.id, playlistId.data, body.data.trackIds);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not reorder this playlist.");
  }
}
