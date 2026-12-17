import { apiErrorResponse } from "@/lib/api/errors";
import { AccessDeniedError, requirePermission } from "@/lib/auth/require-permission";
import { hasPermission } from "@/lib/auth/permissions";
import { updateFeedback } from "@/lib/feedback/service";
import { feedbackUpdateSchema } from "@/lib/validation/feedback";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

type RouteContext = { params: Promise<{ feedbackId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("catalog:read", request);
    if (!hasPermission(user.role, "submission:review") && !hasPermission(user.role, "catalog:manage")) throw new AccessDeniedError(403);
    const body = feedbackUpdateSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Choose a valid status." }, { status: 400 });
    const { feedbackId } = await context.params;
    const result = await updateFeedback({ id: feedbackId, actorId: user.id, ...body.data });
    if (!result) return Response.json({ error: "Report not found." }, { status: 404 });
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not update the report.");
  }
}
