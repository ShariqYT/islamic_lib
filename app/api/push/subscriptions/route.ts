import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { countPushSubscriptions, deletePushSubscription, getPushConfig, savePushSubscription } from "@/lib/push/service";
import { pushSubscriptionSchema, pushUnsubscribeSchema } from "@/lib/validation/push";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  try {
    const user = await requirePermission("account:manage-own", request);
    return Response.json({ configured: Boolean(getPushConfig()), devices: await countPushSubscriptions(user.id) }, { headers: privateHeaders });
  } catch (error) {
    return apiErrorResponse(error, "Could not load background reminder settings.");
  }
}

export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("account:manage-own", request);
    if (!getPushConfig()) return Response.json({ error: "Background reminders are not set up on this site yet." }, { status: 503, headers: privateHeaders });
    const body = pushSubscriptionSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: body.error.issues[0]?.message ?? "This browser's subscription is invalid." }, { status: 400, headers: privateHeaders });
    await savePushSubscription({ userId: user.id, ...body.data, userAgent: request.headers.get("user-agent") ?? undefined });
    return Response.json({ ok: true }, { status: 201, headers: privateHeaders });
  } catch (error) {
    return apiErrorResponse(error, "Could not turn on background reminders.");
  }
}

export async function DELETE(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("account:manage-own", request);
    const body = pushUnsubscribeSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) return Response.json({ error: "Choose the device to turn off." }, { status: 400, headers: privateHeaders });
    await deletePushSubscription(user.id, body.data.endpoint);
    return Response.json({ ok: true }, { headers: privateHeaders });
  } catch (error) {
    return apiErrorResponse(error, "Could not turn off background reminders.");
  }
}
