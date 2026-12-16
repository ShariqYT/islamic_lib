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
    // Only the public, published artwork redirect is shared briefly at the CDN.
    // The signed R2 URL lasts 300s; never serve a stale redirect past this short
    // window. A takedown may take up to 30s to reach an already-warm CDN entry
    // (previously issued signed URLs remain valid until their own expiry).
    return new Response(null, { status: 302, headers: {
      Location: artworkUrl,
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Vercel-CDN-Cache-Control": "public, s-maxage=30",
      "Referrer-Policy": "no-referrer",
    } });
  } catch {
    return Response.json({ error: "Artwork is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  }
}
