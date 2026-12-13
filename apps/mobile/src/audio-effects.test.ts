import { afterEach, describe, expect, it, vi } from 'vitest';
import { currentWebAnalyser, setWebEqualizer } from './audio-effects';

describe('playback analysis', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('connects a real analyser after the playback filters and before the output', () => {
    const chain: string[] = [];
    const analyser = { fftSize: 0, smoothingTimeConstant: 0, connect: vi.fn(() => chain.push('analyser-output')) };
    const filter = () => ({ type: '', frequency: { value: 0 }, Q: { value: 0 }, gain: { setTargetAtTime: vi.fn() }, connect: vi.fn(() => chain.push('filter')) });
    class AudioContextMock {
      state = 'running'; currentTime = 0; destination = {};
      createMediaElementSource() { return { connect: vi.fn(() => chain.push('source')) }; }
      createBiquadFilter() { return filter(); }
      createAnalyser() { return analyser; }
      close() { return Promise.resolve(); }
      resume() { return Promise.resolve(); }
    }
    vi.stubGlobal('AudioContext', AudioContextMock);
    expect(setWebEqualizer({} as HTMLAudioElement, [0, 0, 0, 0, 0], true)).toBe(true);
    expect(currentWebAnalyser()).toBe(analyser);
    expect(analyser.fftSize).toBe(2048);
    expect(chain).toEqual(['source', 'filter', 'filter', 'filter', 'filter', 'filter', 'analyser-output']);
  });
});
