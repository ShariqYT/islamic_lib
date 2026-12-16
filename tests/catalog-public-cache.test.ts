import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ life: vi.fn(), published: vi.fn(), trending: vi.fn(), counts: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ cacheLife: mocks.life }));
vi.mock('@/lib/catalog/service', () => ({ listPublishedTracks: mocks.published, listTrendingTracks: mocks.trending, publishedArtistRecordingCounts: mocks.counts }));
import { cachedHomePublishedTracks, cachedHomeTrendingTracks, cachedHomeArtistCounts } from '@/lib/catalog/public-cache';
beforeEach(() => vi.clearAllMocks());
describe('public home cache scopes', () => {
  it('forwards arguments and sets a bounded lifetime for public data', async () => {
    mocks.published.mockResolvedValue(['track']); mocks.trending.mockResolvedValue(['trend']); mocks.counts.mockResolvedValue({ artist: 1 });
    expect(await cachedHomePublishedTracks(24)).toEqual(['track']);
    expect(await cachedHomeTrendingTracks(12, 30)).toEqual(['trend']);
    expect(await cachedHomeArtistCounts(['artist'])).toEqual({ artist: 1 });
    expect(mocks.life).toHaveBeenCalledTimes(3);
    expect(mocks.life).toHaveBeenCalledWith({ stale: 30, revalidate: 30, expire: 60 });
    expect(mocks.published).toHaveBeenCalledWith(24);
    expect(mocks.trending).toHaveBeenCalledWith(12, 30);
    expect(mocks.counts).toHaveBeenCalledWith(['artist']);
  });
  it('propagates failures instead of storing fabricated empty results', async () => {
    mocks.published.mockRejectedValueOnce(Error('unavailable'));
    await expect(cachedHomePublishedTracks(24)).rejects.toThrow('unavailable');
  });
});
