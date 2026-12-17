import { getPublishedAlbumBySlug, getPublishedArtistBySlug, getPublishedTrackBySlug } from '@/lib/catalog/service';

const cache = { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' };
export async function GET(request: Request, { params }: { params: Promise<{ kind: string; slug: string }> }) {
  const { kind, slug } = await params;
  if (!['artist', 'album', 'track'].includes(kind) || !slug || slug.length > 300 || !/^[\p{L}\p{M}\p{N}-]+$/u.test(slug)) {
    return Response.json({ error: 'Invalid catalog item.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
  const value = Number(new URL(request.url).searchParams.get('page') ?? 1);
  const page = Number.isInteger(value) && value >= 1 && value <= 10_000 ? value : 1;
  try {
    const detail = kind === 'artist' ? await getPublishedArtistBySlug(slug, page) : kind === 'album' ? await getPublishedAlbumBySlug(slug, page) : await getPublishedTrackBySlug(slug);
    if (!detail) return Response.json({ error: 'Catalog item not found.' }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
    // The detail helpers also supply a larger list for website pages; clients use pageTracks.
    if ('tracks' in detail) { const { tracks: _tracks, ...paged } = detail; void _tracks; return Response.json({ detail: paged }, { headers: cache }); }
    return Response.json({ detail }, { headers: cache });
  } catch {
    return Response.json({ error: 'The catalog is temporarily unavailable.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
