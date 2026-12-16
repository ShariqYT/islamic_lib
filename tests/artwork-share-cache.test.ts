import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ find: vi.fn(), sign: vi.fn() }));
vi.mock('@/lib/catalog/service', () => ({ getPublishedTrackArtworkBySlug: mocks.find }));
vi.mock('@/lib/storage/r2', () => ({ createPrivateAudioReadUrl: mocks.sign }));
import { GET } from '@/app/api/catalog/tracks/[slug]/artwork/share/route';
const context = { params: Promise.resolve({ slug: 'test' }) };
beforeEach(() => { vi.resetAllMocks(); });
afterEach(() => vi.unstubAllGlobals());
describe('artwork share endpoint', () => {
  it('briefly caches only validated public artwork to reduce R2 reads', async () => {
    mocks.find.mockResolvedValue({ artworkObjectKey: 'private/image' });
    mocks.sign.mockResolvedValue('https://storage.example/signed');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(new Uint8Array([1, 2]), { headers: { 'content-type': 'image/png' } })));
    const response = await GET(new Request('https://example.com/share'), context);
    expect(response.status).toBe(200);
    expect(response.headers.get('vercel-cdn-cache-control')).toBe('public, s-maxage=30');
    expect(response.headers.get('cache-control')).toBe('public, max-age=0, must-revalidate');
    expect(response.headers.get('content-type')).toBe('image/png');
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([1, 2]);
  });
  it('does not cache unavailable, unpublished or invalid artwork', async () => {
    mocks.find.mockResolvedValueOnce(null).mockResolvedValueOnce({ artworkObjectKey: 'private/image' }).mockRejectedValueOnce(Error());
    mocks.sign.mockResolvedValue('https://storage.example/signed');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('bad', { headers: { 'content-type': 'text/html' } })));
    for (const expected of [404, 502, 503]) {
      const response = await GET(new Request('https://example.com/share'), context);
      expect(response.status).toBe(expected);
      expect(response.headers.get('cache-control')).toContain('no-store');
      expect(response.headers.has('vercel-cdn-cache-control')).toBe(false);
    }
  });
});
