import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ getRelease: vi.fn(), revalidate: vi.fn(), permission: vi.fn(), origin: vi.fn() }));
vi.mock('@/lib/releases', () => ({ RELEASE_CACHE_TAG: 'github-release', getLatestReleaseCached: mocks.getRelease }));
vi.mock('next/cache', () => ({ revalidateTag: mocks.revalidate }));
vi.mock('@/lib/auth/require-permission', () => ({ requirePermission: mocks.permission }));
vi.mock('@/lib/auth/same-origin', () => ({ sameOriginFailureResponse: mocks.origin }));
vi.mock('@/lib/api/errors', () => ({ apiErrorResponse: () => new Response(null, { status: 403, headers: { 'Cache-Control': 'no-store' } }) }));
import { GET } from '@/app/api/releases/latest/route';
import { POST } from '@/app/api/admin/releases/refresh/route';

describe('release cache policy', () => {
  beforeEach(() => { vi.resetAllMocks(); });
  it('caches successful public responses for one day and tags them for refresh', async () => {
    mocks.getRelease.mockResolvedValue({ unavailable: null });
    const response = await GET();
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=0, must-revalidate, s-maxage=86400');
    expect(response.headers.get('Vercel-Cache-Tag')).toBe('github-release');
  });
  it('does not cache unavailable release responses at the CDN', async () => {
    mocks.getRelease.mockResolvedValue({ unavailable: 'offline' });
    const response = await GET();
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('Vercel-Cache-Tag')).toBeNull();
  });
  it('requires permission before expiring release caches', async () => {
    mocks.permission.mockRejectedValueOnce(new Error('forbidden'));
    const request = new Request('https://example.com/api/admin/releases/refresh', { method: 'POST' });
    expect((await POST(request)).status).toBe(403);
    expect(mocks.revalidate).not.toHaveBeenCalled();
    const result = await POST(request);
    expect(result.headers.get('Cache-Control')).toBe('no-store');
    expect(mocks.permission).toHaveBeenCalledWith('catalog:manage', request);
    expect(mocks.revalidate).toHaveBeenCalledWith('github-release', { expire: 0 });
  });
  it('rejects cross-origin requests before checking permission', async () => {
    mocks.origin.mockReturnValue(new Response(null, { status: 403 }));
    expect((await POST(new Request('https://example.com', { method: 'POST' }))).status).toBe(403);
    expect(mocks.permission).not.toHaveBeenCalled();
    expect(mocks.revalidate).not.toHaveBeenCalled();
  });
});
