import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { isTrackFavorite, listFavoriteTracks, setTrackFavorite } from "@/lib/library/service";
import { favoriteTrackSchema, libraryPageSchema } from "@/lib/validation/library";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

export async function GET(request: Request) {
  try {
    const user = await requirePermission("library:manage-own", request);
    const trackId = new URL(request.url).searchParams.get("trackId");
    if (trackId !== null) {
      // Single-track status check, used by the player's heart button.
      const parsed = favoriteTrackSchema.safeParse({ trackId });
      if (!parsed.success) return Response.json({ error: "A valid track identifier is required." }, { status: 400 });
      return Response.json({ favorited: await isTrackFavorite(user.id, parsed.data.trackId) }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const query = libraryPageSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
    if (!query.success) {
      return Response.json({ error: "Invalid pagination.", fields: query.error.flatten().fieldErrors }, { status: 400 });
    }
    const result = await listFavoriteTracks(user.id, query.data.page, query.data.limit);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load your saved tracks.");
  }
}

export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const body = favoriteTrackSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return Response.json({ error: "A valid track identifier is required.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    }
    const result = await setTrackFavorite(user.id, body.data.trackId, true);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not save this track.");
  }
}

export async function DELETE(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const body = favoriteTrackSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return Response.json({ error: "A valid track identifier is required.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    }
    const result = await setTrackFavorite(user.id, body.data.trackId, false);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not remove this saved track.");
  }
}
