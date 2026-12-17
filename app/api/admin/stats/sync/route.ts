import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { sameOriginFailureResponse } from "@/lib/auth/same-origin";
import { syncReleaseDownloads } from "@/lib/stats/downloads";
export async function POST(request: Request) {
  try {
    const origin = sameOriginFailureResponse(request);
    if (origin) return origin;
    await requirePermission("catalog:manage", request);
    const result = await syncReleaseDownloads();
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiErrorResponse(error, "Could not refresh GitHub download counts."); }
}
