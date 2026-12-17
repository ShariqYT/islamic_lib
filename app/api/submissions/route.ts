import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { listMySubmissions, startSubmission } from "@/lib/submissions/service";
import { libraryPageSchema } from "@/lib/validation/library";
import { submissionUploadSchema } from "@/lib/validation/submission";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

export async function GET(request: Request) {
  try {
    const user = await requirePermission("submission:read-own", request);
    const query = libraryPageSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
    if (!query.success) return Response.json({ error: "Invalid pagination." }, { status: 400 });
    const result = await listMySubmissions(user.id, query.data.page, query.data.limit);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load your submissions.");
  }
}

export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("submission:create", request);
    const body = submissionUploadSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return Response.json({ error: "Check the submission details and audio file information.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    }
    const submission = await startSubmission({ userId: user.id, request, data: body.data });
    return Response.json(submission, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not start this submission.");
  }
}
