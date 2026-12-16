import 'server-only';
import { cacheLife } from 'next/cache';
import { listPublishedTracks, listTrendingTracks, publishedArtistRecordingCounts } from './service';

// Only public, already visibility-filtered discovery data is cached. Keep the
// window short: publishing or moderation may take up to the cache expiry to be
// reflected in discovery. Media authorization and signed URLs are never cached.
const discoveryLifetime = { stale: 30, revalidate: 30, expire: 60 };

export async function cachedHomePublishedTracks(limit: number) {
  'use cache';
  cacheLife(discoveryLifetime);
  return listPublishedTracks(limit);
}

export async function cachedHomeTrendingTracks(limit: number, days: number) {
  'use cache';
  cacheLife(discoveryLifetime);
  return listTrendingTracks(limit, days);
}

export async function cachedHomeArtistCounts(slugs: string[]) {
  'use cache';
  cacheLife(discoveryLifetime);
  return publishedArtistRecordingCounts(slugs);
}
