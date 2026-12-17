import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { sendPushToUser } from "@/lib/push/service";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";

/** Sends a test notification to every device the listener enabled. */
export async function POST(request: Request) {
  try {
    const originFailure = sameOriginFailureResponse(request);
    if (originFailure) return originFailure;
    const user = await requirePermission("account:manage-own", request);
    const result = await sendPushToUser(user.id, { title: "Background reminders are on", body: "Your reminders will arrive here even when IslamicLib is closed.", url: "/reminders", tag: `test:${Date.now()}` });
    if (!result.configured) return Response.json({ error: "Background reminders are not set up on this site yet." }, { status: 503 });
    if (!result.sent) return Response.json({ error: "No device could be reached. Turn background reminders off and on again." }, { status: 409 });
    return Response.json({ sent: result.sent }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not send a test notification.");
  }
}
