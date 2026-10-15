import { createPrivateAudioReadUrl } from "@/lib/storage/r2";
import { getOfflineEligibleTrackMediaBySlug } from "@/lib/catalog/service";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const track = await getOfflineEligibleTrackMediaBySlug(slug);
    if (!track) {
      return Response.json({ error: "This recording is not available for offline listening." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    const expiresInSeconds = Math.min(7_200, track.durationSeconds + 300);
    const audioUrl = await createPrivateAudioReadUrl(track.mediaObjectKey, expiresInSeconds);
    return Response.json({ audioUrl, expiresInSeconds }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Offline audio is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
