import { auth } from "@/auth";
import { apiErrorResponse } from "@/lib/api/errors";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { createFeedback } from "@/lib/feedback/service";
import { feedbackInputSchema } from "@/lib/validation/feedback";

/** Public endpoint for reports and corrections; guests may leave an email, everyone is rate limited. */
export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403 });
    const body = feedbackInputSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: body.error.issues[0]?.message ?? "Check the report details." }, { status: 400 });
    const session = await auth().catch(() => null);
    const userId = session?.user?.id ?? null;
    const allowed = await consumeAuthAttempt({ purpose: "feedback", email: userId ?? body.data.email ?? "guest", request, limit: 10, windowSeconds: 60 * 60 });
    if (!allowed) return Response.json({ error: "You've sent a lot of reports in a short time. Please try again later." }, { status: 429 });
    const result = await createFeedback({ ...body.data, userId });
    return Response.json(result, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not send your report.");
  }
}
