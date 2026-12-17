import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { refreshSubmissionUploadUrl } from "@/lib/submissions/service";
import { objectIdSchema } from "@/lib/validation/library";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

type RouteContext = { params: Promise<{ submissionId: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("submission:create", request);
    const { submissionId: rawId } = await context.params;
    const id = objectIdSchema.safeParse(rawId);
    if (!id.success) return Response.json({ error: "Invalid submission identifier." }, { status: 400 });
    const result = await refreshSubmissionUploadUrl(user.id, id.data);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not prepare the upload.");
  }
}
