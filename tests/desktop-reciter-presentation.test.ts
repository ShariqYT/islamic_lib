import { describe, expect, it } from 'vitest';
import { buildReciterCollections } from '../apps/desktop/src/lib/reciters';
import type { Track } from '../apps/desktop/src/types';
const track = (id: string, fields: Partial<Track> = {}): Track => ({ id, title: id, reciter: 'On this device', album: 'Local files', duration: 60, palette: 'blue', mark: id, ...fields });
describe('reciter collection presentation', () => {
  it('preserves scanner groups while distinguishing fallback labels and real albums', () => {
    const groups = buildReciterCollections([track('a'), track('b', { duration: 0 }), track('c', { reciter: 'A', album: 'One' }), track('d', { reciter: 'A', album: 'One' }), track('e', { reciter: 'A', album: 'Unknown album' })]);
    expect(groups[0]).toMatchObject({ name: 'On this device', untagged: true, albumCount: 0, duration: undefined });
    expect(groups[0]?.tracks.map((t) => t.id)).toEqual(['a', 'b']);
    expect(groups[1]).toMatchObject({ name: 'A', untagged: false, albumCount: 1, duration: 180 });
  });
});
