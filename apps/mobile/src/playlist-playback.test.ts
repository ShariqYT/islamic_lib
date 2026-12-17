import { describe, expect, it } from 'vitest';
import { playlistAfter } from './playlist-playback';

describe('playlist playback order', () => {
  it('queues available recordings after the chosen item in playlist order', () => {
    expect(playlistAfter(['a', 'missing', 'c', 'b'], 0, [{ id: 'b' }, { id: 'a' }, { id: 'c' }]).map((item) => item.id)).toEqual(['c', 'b']);
    expect(playlistAfter(['a', 'b'], 1, [{ id: 'a' }, { id: 'b' }])).toEqual([]);
  });
});
