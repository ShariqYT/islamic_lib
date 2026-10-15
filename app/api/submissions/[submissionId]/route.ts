import { apiErrorResponse } from "@/lib/api/errors";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { requirePermission } from "@/lib/auth/require-permission";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { cancelOwnSubmission } from "@/lib/submissions/service";
import { objectIdSchema } from "@/lib/validation/library";

type RouteContext = { params: Promise<{ submissionId: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });

  try {
    const user = await requirePermission("submission:create", request);
    const { submissionId: rawId } = await context.params;
    const id = objectIdSchema.safeParse(rawId);
    if (!id.success) return Response.json({ error: "Invalid submission identifier." }, { status: 400, headers: { "Cache-Control": "no-store" } });

    const allowed = await consumeAuthAttempt({ purpose: "submission-cancel", email: user.id, request, limit: 20, windowSeconds: 60 * 60 });
    if (!allowed) return Response.json({ error: "Too many withdrawal attempts. Wait before trying again." }, { status: 429, headers: { "Cache-Control": "no-store" } });

    const result = await cancelOwnSubmission(user.id, id.data);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not withdraw this submission.");
  }
}
