import { apiErrorResponse } from "@/lib/api/errors";
import { listAdminPlaylists, setAdminPlaylistModeration } from "@/lib/admin/playlists";
import { requirePermission } from "@/lib/auth/require-permission";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { libraryPageSchema, objectIdSchema } from "@/lib/validation/library";
import { z } from "zod";

const moderationSchema = z.object({ status: z.enum(["ACTIVE", "HIDDEN"]) });

export async function GET(request: Request) {
  try {
    await requirePermission("catalog:manage", request);
    const params = new URL(request.url).searchParams;
    const pageInput = libraryPageSchema.safeParse({ page: params.get("page") ?? "1", limit: params.get("limit") ?? "25" });
    const visibility = params.get("visibility") ?? "ALL";
    const query = (params.get("q") ?? "").trim().slice(0, 120);
    if (!pageInput.success || !["ALL", "PUBLIC", "UNLISTED", "PRIVATE"].includes(visibility)) return Response.json({ error: "Invalid playlist filters." }, { status: 400 });
    const result = await listAdminPlaylists({ page: pageInput.data.page, limit: pageInput.data.limit, visibility: visibility as "ALL" | "PUBLIC" | "UNLISTED" | "PRIVATE", ...(query ? { query } : {}) });
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) { return apiErrorResponse(error, "Could not load playlists."); }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requirePermission("catalog:manage", request);
    if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403 });
    const allowed = await consumeAuthAttempt({ purpose: "catalog-deletion", email: actor.id, request, limit: 30, windowSeconds: 60 * 60 });
    if (!allowed) return Response.json({ error: "Playlist moderation limit reached. Try again later." }, { status: 429 });
    const body = await request.json().catch(() => null);
    const id = objectIdSchema.safeParse((body as { playlistId?: unknown } | null)?.playlistId);
    const status = moderationSchema.safeParse(body);
    if (!id.success || !status.success) return Response.json({ error: "Check the playlist and moderation status." }, { status: 400 });
    const result = await setAdminPlaylistModeration(actor.id, id.data, status.data.status);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiErrorResponse(error, "Could not update playlist moderation."); }
}
