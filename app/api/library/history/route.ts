import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { listListeningHistory, startListeningSession } from "@/lib/library/service";
import { historyPageSchema, startListeningSessionSchema } from "@/lib/validation/library";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

export async function GET(request: Request) {
  try {
    const user = await requirePermission("library:manage-own", request);
    const query = historyPageSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
    if (!query.success) {
      return Response.json({ error: "Invalid pagination.", fields: query.error.flatten().fieldErrors }, { status: 400 });
    }
    const result = await listListeningHistory(user.id, query.data.page, query.data.limit, query.data.q);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load your listening history.");
  }
}

export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const body = startListeningSessionSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return Response.json({ error: "A valid track and listening session are required.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    }
    const result = await startListeningSession(user.id, body.data.trackId, body.data.sessionId);
    return Response.json(result, { status: 201, headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not record this listening session.");
  }
}
