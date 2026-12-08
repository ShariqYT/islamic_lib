import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { updateListeningSession } from "@/lib/library/service";
import { updateListeningSessionSchema } from "@/lib/validation/library";
import { z } from "zod";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

type RouteContext = { params: Promise<{ sessionId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("library:manage-own", request);
    const { sessionId: rawSessionId } = await context.params;
    const sessionId = z.string().uuid().safeParse(rawSessionId);
    if (!sessionId.success) return Response.json({ error: "Invalid listening session." }, { status: 400 });
    const body = updateListeningSessionSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) {
      return Response.json({ error: "Check the listening progress.", fields: body.error.flatten().fieldErrors }, { status: 400 });
    }
    await updateListeningSession(user.id, sessionId.data, body.data.secondsPlayed, body.data.completed);
    return Response.json({ updated: true }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not update this listening session.");
  }
}
