import { getPublishedTrackArtworkBySlug } from "@/lib/catalog/service";
import { createPrivateAudioReadUrl } from "@/lib/storage/r2";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const track = await getPublishedTrackArtworkBySlug(slug);
    if (!track) {
      return Response.json({ error: "Published artwork not found." }, { status: 404, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
    }
    const artworkUrl = await createPrivateAudioReadUrl(track.artworkObjectKey, 300);
    return new Response(null, { status: 302, headers: { Location: artworkUrl, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  } catch {
    return Response.json({ error: "Artwork is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  }
}
