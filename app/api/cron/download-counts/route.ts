import { apiErrorResponse } from "@/lib/api/errors";
import { authorizeCronRequest } from "@/lib/cron/authorization";
import { syncReleaseDownloads } from "@/lib/stats/downloads";

/** Weekly download-count sync only; the general maintenance jobs stay unscheduled. */
export async function GET(request: Request) {
  const authorization = authorizeCronRequest(request);
  if (authorization === "misconfigured") return Response.json({ error: "Scheduled download sync is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  if (authorization !== "authorized") return Response.json({ error: "Unauthorized." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const result = await syncReleaseDownloads();
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error, "Could not refresh GitHub download counts.");
  }
}
