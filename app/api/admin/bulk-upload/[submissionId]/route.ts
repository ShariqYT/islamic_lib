import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import { connectToDatabase } from "@/lib/db/connect";
import { cancelOwnSubmission, completeSubmissionUpload, refreshSubmissionUploadUrl, reviewSubmission } from "@/lib/submissions/service";
import { objectIdSchema } from "@/lib/validation/library";
import { SubmissionModel } from "@/models/submission";

type Context = { params: Promise<{ submissionId: string }> };
export async function POST(request: Request, context: Context) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const actor = await requirePermission("catalog:manage", request);
    const id = objectIdSchema.safeParse((await context.params).submissionId);
    if (!id.success) return Response.json({ error: "Invalid upload." }, { status: 400 });
    const data = await request.json().catch(() => null);
    if (data?.action !== "refresh" && data?.action !== "publish" && data?.action !== "cancel") return Response.json({ error: "Invalid action." }, { status: 400 });
    await connectToDatabase();
    const existing = await SubmissionModel.findOne({ _id: id.data, uploader: actor.id, adminDirect: true }).select("status reviewer publishedTrack").lean();
    if (!existing) return Response.json({ error: "Admin upload not found." }, { status: 404 });
    if (data.action === "cancel") {
      const result = await cancelOwnSubmission(actor.id, id.data, { directReview: true });
      return Response.json(result, { headers: { "Cache-Control": "no-store" } });
    }
    if (data.action === "refresh") return Response.json(await refreshSubmissionUploadUrl(actor.id, id.data), { headers: { "Cache-Control": "no-store" } });
    if (existing.status === "APPROVED" && existing.publishedTrack) return Response.json({ status: "PUBLISHED", trackId: existing.publishedTrack.toString() });
    if (existing.status === "UPLOADING" || existing.status === "PENDING") await completeSubmissionUpload(actor.id, id.data);
    if (existing.status !== "IN_REVIEW") await reviewSubmission({ submissionId: id.data, reviewerId: actor.id, reviewerRole: actor.role, decision: { action: "start" } });
    const result = await reviewSubmission({ submissionId: id.data, reviewerId: actor.id, reviewerRole: actor.role, decision: { action: "approve" } });
    return Response.json({ status: "PUBLISHED", trackId: result.trackId }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiErrorResponse(error, "Could not publish this upload. Retry the same item."); }
}
