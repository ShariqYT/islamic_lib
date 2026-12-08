import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { listNotifications, markNotificationRead } from "@/lib/notifications/service";
import { libraryPageSchema, notificationReadSchema } from "@/lib/validation/library";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

export async function GET(request: Request) {
  try {
    const user = await requirePermission("account:manage-own", request);
    const query = libraryPageSchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
    if (!query.success) return Response.json({ error: "Invalid pagination." }, { status: 400 });
    const result = await listNotifications(user.id, query.data.page, query.data.limit);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load your notifications.");
  }
}

export async function PATCH(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("account:manage-own", request);
    const body = notificationReadSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Choose a notification to mark as read." }, { status: 400 });
    const result = await markNotificationRead(user.id, body.data.notificationId);
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not update your notifications.");
  }
}
