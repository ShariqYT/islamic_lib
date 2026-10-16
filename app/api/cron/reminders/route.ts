import { apiErrorResponse } from "@/lib/api/errors";
import { authorizeCronRequest } from "@/lib/cron/authorization";
import { dispatchDueReminders } from "@/lib/push/dispatch";

/**
 * Background reminder delivery. Call every minute (or every few minutes) with
 * `Authorization: Bearer $CRON_SECRET` — see DEPLOYMENT.md for scheduler options.
 */
export async function GET(request: Request) {
  const authorization = authorizeCronRequest(request);
  if (authorization === "misconfigured") return Response.json({ error: "Scheduled jobs are not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  if (authorization !== "authorized") return Response.json({ error: "Unauthorized." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    return Response.json(await dispatchDueReminders(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not send reminders.");
  }
}
