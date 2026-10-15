import { hasPermission } from "@/lib/auth/permissions";
import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { listAdminUsers, updateAdminUser } from "@/lib/admin/users/service";
import { adminUserListQuerySchema, adminUserUpdateRequestSchema } from "@/lib/validation/admin-user";

export async function GET(request: Request) {
  try {
    await requirePermission("users:manage", request);
    const query = adminUserListQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams.entries()));
    if (!query.success) return Response.json({ error: "Invalid user filters." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    const result = await listAdminUsers({
      page: query.data.page,
      limit: query.data.limit,
      query: query.data.q,
      status: query.data.status,
      role: query.data.role,
    });
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not load user accounts.");
  }
}

export async function PATCH(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  try {
    const actor = await requirePermission("users:manage", request);
    const body = adminUserUpdateRequestSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Choose a valid account role or status." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    if (body.data.role !== undefined && !hasPermission(actor.role, "users:manage-roles")) {
      return Response.json({ error: "Only a super administrator can change account roles." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    if (!await consumeAuthAttempt({
      purpose: "user-management",
      email: actor.id,
      request,
      limit: 30,
      windowSeconds: 15 * 60,
    })) return Response.json({ error: "Too many account changes. Wait a few minutes and try again." }, { status: 429, headers: { "Cache-Control": "no-store" } });

    const result = await updateAdminUser({
      actorId: actor.id,
      actorRole: actor.role,
      userId: body.data.userId,
      changes: { role: body.data.role, status: body.data.status },
    });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not update this account.");
  }
}
