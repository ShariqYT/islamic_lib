import { afterEach, describe, expect, it, vi } from 'vitest';
import { setWebEqualizer } from './audio-effects';

describe('playback equalizer', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('connects the playback filters directly to the output', () => {
    const chain: string[] = [];
    const filter = () => ({ type: '', frequency: { value: 0 }, Q: { value: 0 }, gain: { setTargetAtTime: vi.fn() }, connect: vi.fn(() => chain.push('filter')) });
    class AudioContextMock {
      state = 'running'; currentTime = 0; destination = {};
      createMediaElementSource() { return { connect: vi.fn(() => chain.push('source')) }; }
      createBiquadFilter() { return filter(); }
      close() { return Promise.resolve(); }
      resume() { return Promise.resolve(); }
    }
    vi.stubGlobal('AudioContext', AudioContextMock);
    expect(setWebEqualizer({} as HTMLAudioElement, [0, 0, 0, 0, 0], true)).toBe(true);
    expect(chain).toEqual(['source', 'filter', 'filter', 'filter', 'filter', 'filter']);
  });
});
