import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { connectToDatabase } from "@/lib/db/connect";
import { createPrivateAudioReadUrl } from "@/lib/storage/r2";
import { SubmissionModel } from "@/models/submission";
import { objectIdSchema } from "@/lib/validation/library";

type RouteContext = { params: Promise<{ submissionId: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    await requirePermission("submission:review", request);
    const { submissionId: rawId } = await context.params;
    const id = objectIdSchema.safeParse(rawId);
    if (!id.success) return Response.json({ error: "Invalid submission identifier." }, { status: 400 });
    await connectToDatabase();
    const submission = await SubmissionModel.findOne({ _id: id.data, status: { $in: ["PENDING", "IN_REVIEW", "CHANGES_REQUESTED", "APPROVED"] } })
      .select("+durationSeconds +audioObjectKey +artworkObjectKey")
      .lean();
    if (!submission?.audioObjectKey) return Response.json({ error: "This submission has no private audio to preview." }, { status: 404 });
    const expiresInSeconds = Math.min(7_200, (submission.durationSeconds ?? 600) + 300);
    const audioUrl = await createPrivateAudioReadUrl(submission.audioObjectKey, expiresInSeconds);
    const artworkUrl = submission.artworkObjectKey
      ? await createPrivateAudioReadUrl(submission.artworkObjectKey, expiresInSeconds)
      : undefined;
    return Response.json({ audioUrl, artworkUrl, durationSeconds: submission.durationSeconds, expiresInSeconds }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not prepare private audio preview.");
  }
}
