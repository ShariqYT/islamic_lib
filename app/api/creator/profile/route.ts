import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { getOwnCreatorOverview, saveOwnCreatorProfile } from "@/lib/creator/service";
import { creatorProfileSchema } from "@/lib/validation/creator";

export async function GET(request: Request) {
  try {
    const user = await requirePermission("creator:manage-own", request);
    return Response.json(await getOwnCreatorOverview(user.id), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load your creator profile.");
  }
}

export async function POST(request: Request) {
  try {
    const user = await requirePermission("creator:manage-own", request);
    if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403 });
    const allowed = await consumeAuthAttempt({ purpose: "account-security", email: user.id, request, limit: 10, windowSeconds: 60 * 60 });
    if (!allowed) return Response.json({ error: "Profile update limit reached. Try again later." }, { status: 429 });
    const body = creatorProfileSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Check the profile fields and HTTPS links." }, { status: 400 });
    await saveOwnCreatorProfile(user.id, body.data);
    return Response.json(await getOwnCreatorOverview(user.id), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not save your creator profile.");
  }
}
