import { describe, expect, it } from 'vitest';
import { buildAlbumCollections, shuffleAlbumTracks } from '../apps/desktop/src/lib/albums';
import type { Track } from '../apps/desktop/src/types';
const track = (id: string, fields: Partial<Track> = {}): Track => ({ id, title: id, reciter: 'On this device', album: 'Local files', duration: 60, palette: 'blue', mark: id, ...fields });
describe('album collection presentation', () => {
  it('keeps existing grouping keys and does not invent artist, year or duration metadata', () => {
    const groups = buildAlbumCollections([track('a'), track('b', { duration: 0 }), track('c', { album: 'Tagged', reciter: 'A', year: 2020 }), track('d', { album: 'Tagged', reciter: 'B', year: 2021 })]);
    expect(groups[0]).toMatchObject({ name: 'Local files', reciter: 'On this device', untagged: true, duration: undefined });
    expect(groups[1]).toMatchObject({ name: 'Tagged', reciter: 'Various reciters', year: undefined, duration: 120, untagged: false });
    expect(groups[0]?.tracks.map((t) => t.id)).toEqual(['a', 'b']);
  });
  it('shuffles without dropping, repeating or mutating tracks', () => {
    const items = [track('a'), track('b'), track('c')];
    expect(shuffleAlbumTracks(items, () => 0).map((t) => t.id)).toEqual(['b', 'c', 'a']);
    expect(items.map((t) => t.id)).toEqual(['a', 'b', 'c']);
  });
});
