import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { isAlbumSaved, listSavedAlbums, setAlbumSaved } from "@/lib/library/service";
import { favoriteAlbumSchema, libraryPageSchema, objectIdSchema } from "@/lib/validation/library";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

export async function GET(request: Request) {
  try {
    const user = await requirePermission("library:manage-own", request);
    const url = new URL(request.url);
    const albumId = url.searchParams.get("albumId");
    if (albumId !== null) {
      const parsedId = objectIdSchema.safeParse(albumId);
      if (!parsedId.success) return Response.json({ error: "A valid album identifier is required." }, { status: 400 });
      return Response.json({ saved: await isAlbumSaved(user.id, parsedId.data) }, { headers: { "Cache-Control": "private, no-store" } });
    }
    const query = libraryPageSchema.safeParse(Object.fromEntries(url.searchParams.entries()));
    if (!query.success) return Response.json({ error: "Invalid pagination.", fields: query.error.flatten().fieldErrors }, { status: 400 });
    return Response.json(await listSavedAlbums(user.id, query.data.page, query.data.limit), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load your saved albums.");
  }
}

export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const body = favoriteAlbumSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "A valid album identifier is required.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    return Response.json(await setAlbumSaved(user.id, body.data.albumId, true), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not save this album.");
  }
}

export async function DELETE(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const body = favoriteAlbumSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "A valid album identifier is required.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    return Response.json(await setAlbumSaved(user.id, body.data.albumId, false), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not remove this album.");
  }
}
