import { describe, expect, it } from 'vitest';
import { makePlaybackQueue } from '../src/player/playbackQueue';

describe('Android playback contexts', () => {
  it('constructs an independent single-track queue', () => {
    const a = { id: 'a' }, b = { id: 'b' };
    expect(makePlaybackQueue([a], 0)).toEqual({ tracks: [a], index: 0 });
    expect(makePlaybackQueue([b], 0)).toEqual({ tracks: [b], index: 0 });
  });
  it('retains collection order and starts on the requested track', () => {
    const items = ['a', 'b', 'c'];
    const context = makePlaybackQueue(items, 1);
    expect(context).toEqual({ tracks: ['a', 'b', 'c'], index: 1 });
    expect(context.tracks).not.toBe(items);
    expect(makePlaybackQueue(items, 100).index).toBe(2);
    expect(makePlaybackQueue(items, NaN).index).toBe(0);
  });
  it('does not replace playback with an empty list', () => {
    expect(makePlaybackQueue([], 0)).toBeNull();
  });
});
