import { after } from "next/server";
import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { processNotificationEmailOutbox } from "@/lib/email/outbox";
import { completeSubmissionUpload } from "@/lib/submissions/service";
import { autoGenerateSubmissionLyrics } from "@/lib/lyrics/transcription";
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
    const body = await request.json().catch(() => ({}));
    const batchId = body?.emailBatchId === undefined ? undefined : objectIdSchema.safeParse(body.emailBatchId);
    if (batchId && !batchId.success) return Response.json({ error: "Invalid batch identifier." }, { status: 400 });
    if (batchId?.success) await requirePermission("creator:manage-own", request);
    const result = await completeSubmissionUpload(user.id, id.data, batchId?.success ? batchId.data : undefined);
    after(async () => { await processNotificationEmailOutbox().catch(() => undefined); });
    // When the uploader left the lyrics empty, draft synced lyrics from the audio for the reviewer to check.
    after(async () => {
      try {
        await autoGenerateSubmissionLyrics(id.data);
      } catch {
        console.error("Automatic lyrics generation failed.");
      }
    });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not verify the uploaded audio.");
  }
}
