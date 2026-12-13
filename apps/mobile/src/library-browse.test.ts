import { describe, expect, it } from 'vitest';
import { browseRecordings } from './library-browse';
import type { LocalRecording } from './library';
const entry = (id: string, artist?: string, album?: string, favorite = false): LocalRecording => ({ id, name: `${id}.mp3`, title: id, artist, album, favorite, addedAt: Number(id), size: 1, type: 'audio/mpeg', blob: new Blob() });
describe('library browsing', () => {
  const items = [entry('2', 'A', 'Two'), entry('1', 'B', 'One', true), entry('3')];
  it('searches tags and filters favorites', () => {
    expect(browseRecordings(items, 'one', true, 'title', 'none')[0]?.tracks.map((item) => item.id)).toEqual(['1']);
  });
  it('groups recordings and keeps missing tags visible', () => {
    expect(browseRecordings(items, '', false, 'title', 'artist').map((item) => item.label)).toEqual(['A', 'B', 'Unknown reciter']);
  });
  it('sorts by recently added without mutating the source', () => {
    expect(browseRecordings(items, '', false, 'recent', 'none')[0]?.tracks.map((item) => item.id)).toEqual(['3', '2', '1']);
    expect(items.map((item) => item.id)).toEqual(['2', '1', '3']);
  });
});
