import { EQUALIZER_PRESETS, EQUALIZER_BANDS } from '../../desktop/src/lib/eq';

const KEY = 'islamiclib-mobile-player-v1';
export type RepeatMode = 'off' | 'all' | 'one';
export type PlayerPreferences = {
  equalizer: number[];
  equalizerPreset: string;
  equalizerEnabled: boolean;
  speed: number;
  volume: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  crossfadeEnabled: boolean;
  crossfadeSeconds: number;
};

export const equalizerBands = EQUALIZER_BANDS;
export const equalizerPresets = EQUALIZER_PRESETS;
export const defaultPlayerPreferences: PlayerPreferences = {
  equalizer: [0, 0, 0, 0, 0], equalizerPreset: 'Flat', equalizerEnabled: true,
  speed: 1, volume: 100, shuffle: false, repeatMode: 'off', crossfadeEnabled: false, crossfadeSeconds: 4,
};

export function readPlayerPreferences(): PlayerPreferences {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<PlayerPreferences>;
    const equalizer = Array.isArray(value.equalizer) && value.equalizer.length === 5
      ? value.equalizer.map((gain) => Math.round(Math.max(-12, Math.min(12, Number(gain) || 0))))
      : defaultPlayerPreferences.equalizer;
    const preset = typeof value.equalizerPreset === 'string' && (EQUALIZER_PRESETS.some((item) => item.name === value.equalizerPreset) || value.equalizerPreset === 'Custom')
      ? value.equalizerPreset : 'Flat';
    return {
      equalizer, equalizerPreset: preset,
      equalizerEnabled: typeof value.equalizerEnabled === 'boolean' ? value.equalizerEnabled : true,
      speed: typeof value.speed === 'number' && Number.isFinite(value.speed) ? Math.max(0.25, Math.min(2, value.speed)) : 1,
      volume: 100,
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
