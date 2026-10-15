import { apiErrorResponse } from "@/lib/api/errors";
import { deleteOwnAccount } from "@/lib/account/deletion";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { requirePermission } from "@/lib/auth/require-permission";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { accountDeletionSchema } from "@/lib/validation/auth";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return Response.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });

  try {
    const sessionUser = await requirePermission("account:manage-own", request);
    const body = accountDeletionSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Enter your current password and type DELETE to confirm account removal." }, { status: 400, headers: { "Cache-Control": "no-store" } });

    const allowed = await consumeAuthAttempt({
      purpose: "account-deletion",
      email: sessionUser.id,
      request,
      limit: 3,
      windowSeconds: 60 * 60,
    });
    if (!allowed) return Response.json({ error: "Too many deletion attempts. Please wait before trying again." }, { status: 429, headers: { "Cache-Control": "no-store" } });

    const result = await deleteOwnAccount({ userId: sessionUser.id, currentPassword: body.data.currentPassword });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not delete your account.");
  }
}
