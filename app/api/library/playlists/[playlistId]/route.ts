import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { deletePlaylist, getPlaylist, updatePlaylist } from "@/lib/library/service";
import { playlistIdSchema, updatePlaylistSchema } from "@/lib/validation/library";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

type RouteContext = { params: Promise<{ playlistId: string }> };

async function getPlaylistId(context: RouteContext) {
  const params = await context.params;
  return playlistIdSchema.safeParse(params.playlistId);
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await requirePermission("library:manage-own", request);
    const playlistId = await getPlaylistId(context);
    if (!playlistId.success) return Response.json({ error: "Invalid playlist identifier." }, { status: 400 });
    const playlist = await getPlaylist(user.id, playlistId.data);
    return Response.json({ playlist }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load this playlist.");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const playlistId = await getPlaylistId(context);
    if (!playlistId.success) return Response.json({ error: "Invalid playlist identifier." }, { status: 400 });
    const body = updatePlaylistSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return Response.json({ error: "Check the playlist details.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    }
    const playlist = await updatePlaylist(user.id, playlistId.data, body.data);
    return Response.json({ playlist }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not update this playlist.");
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const playlistId = await getPlaylistId(context);
    if (!playlistId.success) return Response.json({ error: "Invalid playlist identifier." }, { status: 400 });
    await deletePlaylist(user.id, playlistId.data);
    return Response.json({ deleted: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not delete this playlist.");
  }
}
