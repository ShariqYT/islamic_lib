import { createPrivateAudioReadUrl } from "@/lib/storage/r2";
import { getPublishedTrackMediaBySlug } from "@/lib/catalog/service";
import { AccessDeniedError, requirePermission } from "@/lib/auth/require-permission";

type RouteContext = { params: Promise<{ slug: string }> };

const noStore = { "Cache-Control": "private, no-store" };

export async function GET(request: Request, context: RouteContext) {
  try {
    // Listening requires an account: signed audio links are only issued to signed-in listeners.
    await requirePermission("account:manage-own", request);
    const { slug } = await context.params;
    const track = await getPublishedTrackMediaBySlug(slug);
    if (!track) {
      return Response.json({ error: "Published audio not found." }, { status: 404, headers: noStore });
    }
    const expiresInSeconds = Math.min(7_200, track.durationSeconds + 300);
    const audioUrl = await createPrivateAudioReadUrl(track.mediaObjectKey, expiresInSeconds);
    return Response.json({ audioUrl, expiresInSeconds }, { headers: noStore });
  } catch (error) {
    if (error instanceof AccessDeniedError) {
      return Response.json({ error: "Sign in to listen to this recording.", code: "SIGN_IN_REQUIRED" }, { status: error.status, headers: noStore });
    }
    return Response.json({ error: "Audio is temporarily unavailable." }, { status: 503, headers: noStore });
  }
}
