import { EQUALIZER_PRESETS, EQUALIZER_BANDS } from '../../desktop/src/lib/eq';
import { VISUALIZER_MODES, VISUALIZER_FPS } from '../../desktop/src/lib/visualizer';

const KEY = 'islamiclib-mobile-player-v1';
export type VisualizerMode = typeof VISUALIZER_MODES[number];
export type VisualizerQuality = 'efficient' | 'balanced' | 'high';
export type VisualizerFps = 'auto' | typeof VISUALIZER_FPS[number];
export type RepeatMode = 'off' | 'all' | 'one';
export type PlayerPreferences = {
  equalizer: number[];
  equalizerPreset: string;
  equalizerEnabled: boolean;
  visualizerMode: VisualizerMode;
  visualizerQuality: VisualizerQuality;
  visualizerFps: VisualizerFps;
  speed: number;
  volume: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  crossfadeEnabled: boolean;
  crossfadeSeconds: number;
};

export const equalizerBands = EQUALIZER_BANDS;
export const equalizerPresets = EQUALIZER_PRESETS;
export const visualizerModes = VISUALIZER_MODES;
export const visualizerFpsOptions = VISUALIZER_FPS;
export const defaultPlayerPreferences: PlayerPreferences = {
  equalizer: [0, 0, 0, 0, 0], equalizerPreset: 'Flat', equalizerEnabled: true,
  visualizerMode: 'Spectrum', visualizerQuality: 'balanced', visualizerFps: 'auto',
  speed: 1, volume: 72, shuffle: false, repeatMode: 'off', crossfadeEnabled: false, crossfadeSeconds: 4,
};

export function readPlayerPreferences(): PlayerPreferences {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<PlayerPreferences>;
    const equalizer = Array.isArray(value.equalizer) && value.equalizer.length === 5
      ? value.equalizer.map((gain) => Math.round(Math.max(-12, Math.min(12, Number(gain) || 0))))
      : defaultPlayerPreferences.equalizer;
    const preset = typeof value.equalizerPreset === 'string' && (EQUALIZER_PRESETS.some((item) => item.name === value.equalizerPreset) || value.equalizerPreset === 'Custom')
      ? value.equalizerPreset : 'Flat';
    const fps = value.visualizerFps === 'auto' || VISUALIZER_FPS.includes(value.visualizerFps as typeof VISUALIZER_FPS[number]) ? value.visualizerFps! : 'auto';
    return {
      equalizer, equalizerPreset: preset,
      equalizerEnabled: typeof value.equalizerEnabled === 'boolean' ? value.equalizerEnabled : true,
      visualizerMode: VISUALIZER_MODES.includes(value.visualizerMode as VisualizerMode) ? value.visualizerMode! : 'Spectrum',
      visualizerQuality: value.visualizerQuality === 'efficient' || value.visualizerQuality === 'high' ? value.visualizerQuality : 'balanced',
      visualizerFps: fps as VisualizerFps,
      speed: typeof value.speed === 'number' && Number.isFinite(value.speed) ? Math.max(0.25, Math.min(2, value.speed)) : 1,
      volume: typeof value.volume === 'number' && Number.isFinite(value.volume) ? Math.round(Math.max(0, Math.min(100, value.volume))) : 72,
      shuffle: value.shuffle === true,
      repeatMode: value.repeatMode === 'all' || value.repeatMode === 'one' ? value.repeatMode : 'off',
      crossfadeEnabled: value.crossfadeEnabled === true,
      crossfadeSeconds: typeof value.crossfadeSeconds === 'number' && Number.isFinite(value.crossfadeSeconds) ? Math.round(Math.max(1, Math.min(12, value.crossfadeSeconds))) : 4,
    };
  } catch { return { ...defaultPlayerPreferences, equalizer: [...defaultPlayerPreferences.equalizer] }; }
}

export function savePlayerPreferences(value: PlayerPreferences): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(value)); return true; } catch { return false; }
}

/** Never offer rates above the measured display refresh rate. */
export function fpsOptionsForDisplay(rate: number) {
  return VISUALIZER_FPS.filter((fps) => fps <= (Number.isFinite(rate) && rate > 0 ? rate : 60)).map((fps) => ({ value: String(fps), label: `${fps} FPS` }));
}
export function effectiveVisualizerFps(fps: VisualizerFps, rate: number): VisualizerFps {
  return fps !== 'auto' && fps > rate ? 'auto' : fps;
}
