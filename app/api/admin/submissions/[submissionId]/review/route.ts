import { after } from "next/server";
import { apiErrorResponse } from "@/lib/api/errors";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { processNotificationEmailOutbox } from "@/lib/email/outbox";
import { requirePermission } from "@/lib/auth/require-permission";
import { deleteSubmissionAsAdmin, getSubmissionRefinement, refineSubmission, reviewSubmission } from "@/lib/submissions/service";
import { objectIdSchema } from "@/lib/validation/library";
import { submissionRefineSchema, submissionReviewSchema } from "@/lib/validation/submission-review";

type RouteContext = { params: Promise<{ submissionId: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const reviewer = await requirePermission("submission:review", request);
    const { submissionId: rawId } = await context.params;
    const id = objectIdSchema.safeParse(rawId);
    if (!id.success) return Response.json({ error: "Invalid submission identifier." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const result = await getSubmissionRefinement({ submissionId: id.data, reviewerId: reviewer.id, reviewerRole: reviewer.role });
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load the editable submission details.");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    const reviewer = await requirePermission("submission:review", request);
    const { submissionId: rawId } = await context.params;
    const id = objectIdSchema.safeParse(rawId);
    if (!id.success) return Response.json({ error: "Invalid submission identifier." }, { status: 400 });
    const body = submissionRefineSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Check the refined submission details and try again.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    const result = await refineSubmission({ submissionId: id.data, reviewerId: reviewer.id, reviewerRole: reviewer.role, changes: body.data });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not refine this submission.");
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const reviewer = await requirePermission("submission:review", request);
    const { submissionId: rawId } = await context.params;
    const id = objectIdSchema.safeParse(rawId);
    if (!id.success) return Response.json({ error: "Invalid submission identifier." }, { status: 400 });
    const raw = await request.json().catch(() => null);
    const body = submissionReviewSchema.safeParse(raw);
    const batchId = raw?.emailBatchId === undefined ? undefined : objectIdSchema.safeParse(raw.emailBatchId);
    if (batchId && (!batchId.success || raw?.action !== "approve")) return Response.json({ error: "Invalid batch identifier." }, { status: 400 });
    if (batchId && !isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403 });
    if (!body.success) {
      return Response.json({ error: "Check the review decision and note.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    }
    const result = await reviewSubmission({
      submissionId: id.data,
      reviewerId: reviewer.id,
      reviewerRole: reviewer.role,
      decision: body.data,
      ...(batchId?.success ? { emailBatchId: batchId.data } : {}),
    });
    if (body.data.action !== "start") {
      after(async () => { await processNotificationEmailOutbox().catch(() => undefined); });
    }
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not record this review decision.");
  }
}

/** Administrators can permanently remove a submission that never became a catalog recording (files included). */
export async function DELETE(request: Request, context: RouteContext) {
  try {
    const admin = await requirePermission("catalog:manage", request);
    const { submissionId: rawId } = await context.params;
    const id = objectIdSchema.safeParse(rawId);
    if (!id.success) return Response.json({ error: "Invalid submission identifier." }, { status: 400 });
    const result = await deleteSubmissionAsAdmin({ submissionId: id.data, actorId: admin.id });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not delete this submission.");
  }
}
