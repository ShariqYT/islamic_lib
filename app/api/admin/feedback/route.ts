import { connection } from "next/server";
import { apiErrorResponse } from "@/lib/api/errors";
import { AccessDeniedError, requirePermission } from "@/lib/auth/require-permission";
import { hasPermission } from "@/lib/auth/permissions";
import { listFeedback } from "@/lib/feedback/service";
import { feedbackQuerySchema } from "@/lib/validation/feedback";

export async function GET(request: Request) {
  // Read request-scoped authentication only at request time, not during prerender.
  await connection();
  try {
    const user = await requirePermission("catalog:read", request);
    if (!hasPermission(user.role, "submission:review") && !hasPermission(user.role, "catalog:manage")) throw new AccessDeniedError(403);
    const query = feedbackQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!query.success) return Response.json({ error: "Invalid filters." }, { status: 400 });
    return Response.json(await listFeedback(query.data), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load feedback.");
  }
}
