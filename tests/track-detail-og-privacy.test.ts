import { afterEach, describe, expect, it, vi } from 'vitest';
import { TrackModel } from '@/models/track';
import { ArtistModel } from '@/models/artist';
import { LyricModel } from '@/models/lyric';
vi.mock('server-only', () => ({}));
vi.mock('@/lib/db/connect', () => ({ connectToDatabase: vi.fn() }));
import { getPublishedTrackBySlug, getPublishedTrackForOg } from '@/lib/catalog/service';

const query = (value: unknown) => ({ select: () => ({ lean: async () => value }) });
afterEach(() => vi.restoreAllMocks());
describe('track detail visibility and private keys', () => {
  it('only supplies artwork object keys to the server-only OG helper', async () => {
    vi.spyOn(TrackModel, 'findOne').mockReturnValue(query({ _id: 'track-id', title: 'Track', slug: 'track', primaryArtist: 'artist-id', album: null, durationSeconds: 60, language: 'English', artworkObjectKey: 'private/key.jpg' }) as never);
    vi.spyOn(ArtistModel, 'findOne').mockReturnValue(query({ name: 'Artist', slug: 'artist' }) as never);
    vi.spyOn(LyricModel, 'findOne').mockReturnValue(query(null) as never);
    const publicDetail = await getPublishedTrackBySlug('track');
    expect(publicDetail).not.toHaveProperty('artworkObjectKey');
    expect(JSON.stringify(publicDetail)).not.toContain('private/key.jpg');
    const card = await getPublishedTrackForOg('track');
    expect(card?.artworkObjectKey).toBe('private/key.jpg');
  });
  it('does not expose artwork when the artist is not published', async () => {
    vi.spyOn(TrackModel, 'findOne').mockReturnValue(query({ _id: 'track-id', primaryArtist: 'artist-id', album: null, artworkObjectKey: 'private/key.jpg' }) as never);
    vi.spyOn(ArtistModel, 'findOne').mockReturnValue(query(null) as never);
    vi.spyOn(LyricModel, 'findOne').mockReturnValue(query(null) as never);
    expect(await getPublishedTrackForOg('track')).toBeNull();
  });
});
