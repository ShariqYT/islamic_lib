import { getPublishedTrackArtworkBySlug } from "@/lib/catalog/service";
import { createPrivateAudioReadUrl } from "@/lib/storage/r2";

type RouteContext = { params: Promise<{ slug: string }> };

/** Same-origin artwork for canvas export; the normal artwork endpoint redirects to R2. */
export async function GET(_request: Request, context: RouteContext) {
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  try {
    const { slug } = await context.params;
    const track = await getPublishedTrackArtworkBySlug(slug);
    if (!track) return new Response(null, { status: 404, headers });
    const url = await createPrivateAudioReadUrl(track.artworkObjectKey, 300);
    const upstream = await fetch(url, { signal: AbortSignal.timeout(8000), cache: "no-store" });
    const contentType = upstream.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (!upstream.ok || !upstream.body || !contentType?.startsWith("image/")) {
      return new Response(null, { status: 502, headers });
    }
    // Public artwork only: briefly share the successful image between requests.
    // No stale window: takedowns and replacements propagate on the next CDN
    // miss, at most 30 seconds after an entry was stored.
    return new Response(upstream.body, { headers: {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Vercel-CDN-Cache-Control": "public, s-maxage=30",
      "X-Content-Type-Options": "nosniff",
      "Content-Type": contentType,
    } });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
