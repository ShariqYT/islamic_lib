import { z } from "zod";
import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { getEmailPreferences, setWeeklyDigest } from "@/lib/email/digest";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

const privateHeaders = { "Cache-Control": "private, no-store" };
const updateSchema = z.object({ weeklyDigest: z.boolean() }).strict();

export async function GET(request: Request) {
  try {
    const user = await requirePermission("account:manage-own", request);
    return Response.json(await getEmailPreferences(user.id), { headers: privateHeaders });
  } catch (error) {
    return apiErrorResponse(error, "Could not load your email preferences.");
  }
}

export async function PATCH(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("account:manage-own", request);
    const body = updateSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Choose whether to receive the weekly digest." }, { status: 400, headers: privateHeaders });
    await setWeeklyDigest(user.id, body.data.weeklyDigest);
    return Response.json({ weeklyDigest: body.data.weeklyDigest }, { headers: privateHeaders });
  } catch (error) {
    return apiErrorResponse(error, "Could not update your email preferences.");
  }
}
