import { createPrivateAudioReadUrl } from "@/lib/storage/r2";
import { getOfflineEligibleTrackMediaBySlug } from "@/lib/catalog/service";
import { AccessDeniedError, requirePermission } from "@/lib/auth/require-permission";

type RouteContext = { params: Promise<{ slug: string }> };

const noStore = { "Cache-Control": "private, no-store" };

export async function GET(request: Request, context: RouteContext) {
  try {
    // Offline copies are a listening feature too, so they need a signed-in account.
    await requirePermission("account:manage-own", request);
    const { slug } = await context.params;
    const track = await getOfflineEligibleTrackMediaBySlug(slug);
    if (!track) {
      return Response.json({ error: "This recording is not available for offline listening." }, { status: 404, headers: noStore });
    }
    const expiresInSeconds = Math.min(7_200, track.durationSeconds + 300);
    const audioUrl = await createPrivateAudioReadUrl(track.mediaObjectKey, expiresInSeconds);
    return Response.json({ audioUrl, expiresInSeconds }, { headers: noStore });
  } catch (error) {
    if (error instanceof AccessDeniedError) {
      return Response.json({ error: "Sign in to save recordings for offline listening.", code: "SIGN_IN_REQUIRED" }, { status: error.status, headers: noStore });
    }
    return Response.json({ error: "Offline audio is temporarily unavailable." }, { status: 503, headers: noStore });
  }
}
