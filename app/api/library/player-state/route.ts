import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { loadOwnPlayerState, saveOwnPlayerState } from "@/lib/player/sync-service";
import { playerStateSchema } from "@/lib/validation/player-state";

export async function GET(request: Request) {
  try {
    const user = await requirePermission("library:manage-own", request);
    return Response.json({ userId: user.id, state: await loadOwnPlayerState(user.id) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load synchronized player state.");
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requirePermission("library:manage-own", request);
    if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403 });
    const allowed = await consumeAuthAttempt({ purpose: "player-sync", email: user.id, request, limit: 600, windowSeconds: 60 * 60 });
    if (!allowed) return Response.json({ error: "Player sync is temporarily rate limited." }, { status: 429 });
    const body = playerStateSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Invalid player state." }, { status: 400 });
    const result = await saveOwnPlayerState(user.id, body.data);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not synchronize player state.");
  }
}
