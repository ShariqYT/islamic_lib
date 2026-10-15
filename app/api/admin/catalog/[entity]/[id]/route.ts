import { z } from "zod";
import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { deleteAdminCatalogEntity, getAdminTrackDetails, updateAdminCatalogEntity } from "@/lib/catalog/admin-service";
import type { AdminCatalogEntity } from "@/lib/catalog/admin-rules";
import { objectIdSchema } from "@/lib/validation/library";
import { adminAlbumUpdateSchema, adminArtistUpdateSchema, adminTrackUpdateSchema } from "@/lib/validation/admin-catalog";

type RouteContext = { params: Promise<{ entity: string; id: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    await requirePermission("catalog:manage", request);
    const { entity: rawEntity, id: rawId } = await context.params;
    const entity = z.enum(["artists", "albums", "tracks"]).safeParse(rawEntity);
    const id = objectIdSchema.safeParse(rawId);
    if (!entity.success || !id.success || entity.data !== "tracks") return Response.json({ error: "Invalid catalog record." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const result = await getAdminTrackDetails(id.data);
    if (!result) return Response.json({ error: "Track not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load this track for editing.");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    const actor = await requirePermission("catalog:manage", request);
    const { entity: rawEntity, id: rawId } = await context.params;
    const entity = z.enum(["artists", "albums", "tracks"]).safeParse(rawEntity);
    const id = objectIdSchema.safeParse(rawId);
    if (!entity.success || !id.success) return Response.json({ error: "Invalid catalog record." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const rawBody = await request.json().catch(() => null);
    const body = entity.data === "artists" ? adminArtistUpdateSchema.safeParse(rawBody)
      : entity.data === "albums" ? adminAlbumUpdateSchema.safeParse(rawBody)
        : adminTrackUpdateSchema.safeParse(rawBody);
    if (!body.success) return Response.json({ error: "Check the catalog fields and try again." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const result = await updateAdminCatalogEntity({ entity: entity.data as AdminCatalogEntity, id: id.data, actorId: actor.id, changes: body.data });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not update this catalog record.");
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    const actor = await requirePermission("catalog:manage", request);
    const { entity: rawEntity, id: rawId } = await context.params;
    const entity = z.enum(["artists", "albums", "tracks"]).safeParse(rawEntity);
    const id = objectIdSchema.safeParse(rawId);
    if (!entity.success || !id.success) return Response.json({ error: "Invalid catalog record." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const allowed = await consumeAuthAttempt({ purpose: "catalog-deletion", email: actor.id, request, limit: 30, windowSeconds: 60 * 60 });
    if (!allowed) return Response.json({ error: "Too many catalog deletions. Wait before trying again." }, { status: 429, headers: { "Cache-Control": "no-store" } });
    const result = await deleteAdminCatalogEntity({ entity: entity.data as AdminCatalogEntity, id: id.data, actorId: actor.id });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not delete this catalog record.");
  }
}
