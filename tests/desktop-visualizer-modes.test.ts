import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { normalizeVisualizerMode, VISUALIZER_MODES, VISUALIZER_OPTIONS } from '../apps/desktop/src/lib/visualizer';
import { frequencyBandLevel } from '../apps/desktop/src/lib/visualizerMath';

describe('desktop visualizers', () => {
  it('offers the three styles and None and replaces retired preferences', () => {
    expect(VISUALIZER_MODES).toEqual(['None', 'Spectrum', 'Mirror', 'Waveform']);
    expect(VISUALIZER_OPTIONS.map((item) => item.value)).toEqual(VISUALIZER_MODES);
    for (const old of ['Halo', 'Nebula', 'NCS', undefined]) expect(normalizeVisualizerMode(old)).toBe('Spectrum');
    expect(normalizeVisualizerMode('Mirror')).toBe('Mirror');
    expect(normalizeVisualizerMode('None')).toBe('None');
    const store = readFileSync('apps/desktop/src/stores/player.ts', 'utf8');
    expect(store).toContain('viz: normalizeVisualizerMode((persistedState as Partial<Store> | undefined)?.viz ?? currentState.viz)');
    expect(store).toContain('setViz: (viz) => set({ viz: normalizeVisualizerMode(viz) })');
  });
  it('unmounts the canvas in all three player surfaces when None is selected', () => {
    for (const file of ['NowPlayingDeck', 'ZenMode', 'MiniPlayerPiP']) {
      const surface = readFileSync(`apps/desktop/src/components/${file}.tsx`, 'utf8');
      expect(surface).toContain('viz !== "None"');
    }
  });
  it('uses signal from each frequency band instead of a single bin', () => {
    const data = new Uint8Array(128);
    expect(frequencyBandLevel(data, 3, 8)).toBe(0);
    data[17] = 255;
    expect(frequencyBandLevel(data, 3, 8)).toBeGreaterThan(0);
    expect(frequencyBandLevel(new Uint8Array(), 0, 8)).toBe(0);
  });
  it('renders the supported modes without retired drawing branches', () => {
    const canvas = readFileSync('apps/desktop/src/components/AudioVisualizer.tsx', 'utf8');
    expect(canvas).toContain('frequencyBandLevel(data, i, count)');
    expect(canvas).toContain('const points = Math.max(2, Math.min(data.length, Math.ceil(width)))');
    expect(canvas).not.toMatch(/wantsHalo|wantsNebula|wantsNcs/);
  });
});
