import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { processNotificationEmailOutbox } from "@/lib/email/outbox";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    await requirePermission("submission:review", request);
    const result = await processNotificationEmailOutbox(10);
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not process queued notification emails.");
  }
}
