import { connection } from "next/server";
import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { listSubmissionsForReview } from "@/lib/submissions/service";
import { reviewQueueQuerySchema } from "@/lib/validation/submission-review";

export async function GET(request: Request) {
  // Read request-scoped authentication only at request time, not during prerender.
  await connection();
  try {
    await requirePermission("submission:review", request);
    const query = reviewQueueQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
    if (!query.success) return Response.json({ error: "Invalid review filters." }, { status: 400 });
    const result = await listSubmissionsForReview(query.data);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load the review queue.");
  }
}
