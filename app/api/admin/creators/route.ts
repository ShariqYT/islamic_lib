import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { listCreatorProfilesForReview, reviewCreatorProfile } from "@/lib/creator/service";
import { libraryPageSchema, objectIdSchema } from "@/lib/validation/library";
import { creatorProfileStatusSchema } from "@/lib/validation/creator";

export async function GET(request: Request) {
  try {
    await requirePermission("users:manage", request);
    const params = new URL(request.url).searchParams;
    const pageInput = libraryPageSchema.safeParse({ page: params.get("page") ?? "1", limit: params.get("limit") ?? "25" });
    const status = params.get("status") ?? "PENDING";
    if (!pageInput.success || !["PENDING", "VERIFIED", "SUSPENDED"].includes(status)) return Response.json({ error: "Invalid creator profile filters." }, { status: 400 });
    const result = await listCreatorProfilesForReview(status as "PENDING" | "VERIFIED" | "SUSPENDED", pageInput.data.page, pageInput.data.limit);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load creator profiles.");
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("users:manage", request);
    if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403 });
    const allowed = await consumeAuthAttempt({ purpose: "user-management", email: actor.id, request, limit: 30, windowSeconds: 60 * 60 });
    if (!allowed) return Response.json({ error: "Creator review limit reached. Try again later." }, { status: 429 });
    const body = await request.json().catch(() => null);
    const parsed = creatorProfileStatusSchema.safeParse(body);
    const profileId = objectIdSchema.safeParse((body as { profileId?: unknown } | null)?.profileId);
    if (!parsed.success || !profileId.success) return Response.json({ error: "Check the profile and review status." }, { status: 400 });
    return Response.json(await reviewCreatorProfile(actor.id, profileId.data, parsed.data.status), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not update the creator profile.");
  }
}
