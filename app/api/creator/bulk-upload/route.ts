import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import { connectToDatabase } from "@/lib/db/connect";
import { submissionUploadSchema } from "@/lib/validation/submission";
import { objectIdSchema } from "@/lib/validation/library";
import { startSubmission } from "@/lib/submissions/service";
import { SubmissionModel } from "@/models/submission";

/** Creators only submit to review; the stable ID makes lost responses safe to retry. */
export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("creator:manage-own", request);
    const raw = await request.json().catch(() => null);
    const id = objectIdSchema.safeParse(raw?.submissionId);
    const body = submissionUploadSchema.safeParse(raw);
    if (!id.success) return Response.json({ error: "Invalid upload identifier." }, { status: 400 });
    if (!body.success) return Response.json({ error: "Check the submission details, rights confirmation and file format or size.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    await connectToDatabase();
    const existing = await SubmissionModel.findOne({ _id: id.data }).select("uploader status +adminDirect").lean();
    if (existing) {
      if (existing.adminDirect || existing.uploader.toString() !== user.id) return Response.json({ error: "Upload identifier is unavailable." }, { status: 409 });
      return Response.json({ submissionId: id.data, status: existing.status }, { headers: { "Cache-Control": "no-store" } });
    }
    const result = await startSubmission({ userId: user.id, request, data: body.data, creatorBulk: true, submissionId: id.data });
    return Response.json(result, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiErrorResponse(error, "Could not start the submission."); }
}
