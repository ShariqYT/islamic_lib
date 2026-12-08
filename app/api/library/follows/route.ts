import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { isArtistFollowed, listFollowedArtists, setArtistFollowed } from "@/lib/library/service";
import { followArtistSchema, libraryPageSchema, objectIdSchema } from "@/lib/validation/library";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

export async function GET(request: Request) {
  try {
    const user = await requirePermission("library:manage-own", request);
    const url = new URL(request.url);
    const artistId = url.searchParams.get("artistId");
    if (artistId !== null) {
      const parsedId = objectIdSchema.safeParse(artistId);
      if (!parsedId.success) return Response.json({ error: "A valid artist identifier is required." }, { status: 400 });
      return Response.json({ followed: await isArtistFollowed(user.id, parsedId.data) }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const query = libraryPageSchema.safeParse(Object.fromEntries(url.searchParams.entries()));
    if (!query.success) return Response.json({ error: "Invalid pagination.", fields: query.error.flatten().fieldErrors }, { status: 400 });
    return Response.json(await listFollowedArtists(user.id, query.data.page, query.data.limit), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load the artists you follow.");
  }
}

export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const body = followArtistSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "A valid artist identifier is required.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    return Response.json(await setArtistFollowed(user.id, body.data.artistId, true), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not follow this artist.");
  }
}

export async function DELETE(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const body = followArtistSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "A valid artist identifier is required.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    return Response.json(await setArtistFollowed(user.id, body.data.artistId, false), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not unfollow this artist.");
  }
}
