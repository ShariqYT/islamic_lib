import { getPublishedTrackBySlug } from "@/lib/catalog/service";

type RouteContext = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const track = await getPublishedTrackBySlug(slug);
    if (!track) {
      return Response.json({ error: "Published lyrics not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    return Response.json({ lyrics: track.lyrics }, {
      headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900" },
    });
  } catch {
    return Response.json({ error: "Lyrics are temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
