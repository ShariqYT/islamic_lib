/**
 * Equalizer facade for Android (native `android.media.audiofx.Equalizer` on
 * the global output mix — see modules/audiofx). Mirrors the desktop's
 * five-band console: same targets (60/230/910/3.6k/14k Hz), same presets,
 * same ±12 dB range. iOS/web report unavailable and every call is a no-op,
 * so the UI can hide itself. Gains/preset/enabled persist in AsyncStorage
 * and are applied at startup.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const EQ_BANDS = ['60 Hz', '250 Hz', '1 kHz', '4 kHz', '12 kHz'] as const;
export const EQ_BAND_LABELS = ['60', '250', '1k', '4k', '12k'] as const;
export const EQ_GAIN_MIN = -12;
export const EQ_GAIN_MAX = 12;

export const EQ_PRESETS: { name: string; detail: string; bands: number[] }[] = [
  { name: 'Flat', detail: 'No tonal adjustment', bands: [0, 0, 0, 0, 0] },
  { name: 'Nasheed', detail: 'Presence for lead vocals with restrained lows', bands: [-2, -1, 2, 2, -1] },
  { name: 'Duff', detail: 'Gentle frame-drum weight without harsh highs', bands: [2, 1, 0, -1, -2] },
  { name: 'Vocal', detail: 'Forward midrange for spoken or sung voices', bands: [-2, 0, 3, 3, 1] },
  { name: 'Warm', detail: 'Fuller low end and softened top end', bands: [3, 2, 0, -1, -2] },
  { name: 'Bass', detail: 'More low-frequency impact', bands: [5, 3, 0, -1, -1] },
  { name: 'Presence', detail: 'Extra definition in upper mids', bands: [-1, -1, 1, 3, 2] },
  { name: 'Soft', detail: 'Smooth, relaxed treble', bands: [1, 1, -1, -1, -2] },
];

export interface EqSnapshot {
  enabled: boolean;
  preset: string;
  bands: number[];
}

const KEY = 'il.eq.v1';
const FLAT: EqSnapshot = { enabled: false, preset: 'Flat', bands: [0, 0, 0, 0, 0] };

interface NativeEq {
  isAvailable(): boolean;
  setBandLevels(gainsDb: number[]): boolean;
  setEnabled(enabled: boolean): boolean;
  getBandLevels(): number[];
}

let nativeEq: NativeEq | null = null;
try {
  // Local Expo module (modules/audiofx) — throws at import time when it is
  // not linked into this build; every call degrades to a safe no-op.
  nativeEq = require('../modules/audiofx/src/AudioFxModule').default ?? null;
} catch {
  nativeEq = null;
}

export function eqAvailable(): boolean {
  try {
    return Boolean(nativeEq && nativeEq.isAvailable());
  } catch {
    return false;
  }
}

function applyNative(snapshot: EqSnapshot): void {
  if (!nativeEq) return;
  try {
    nativeEq.setBandLevels(snapshot.bands);
    nativeEq.setEnabled(snapshot.enabled);
  } catch {
    /* best-effort — audio must never break */
  }
}

export async function loadEq(defaultEnabled = false): Promise<EqSnapshot> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<EqSnapshot>) : null;
    const bands = Array.isArray(parsed?.bands) && parsed!.bands!.length === 5
      ? parsed!.bands!.map((v) => clampGain(Number(v) || 0))
      : [...FLAT.bands];
    const snapshot: EqSnapshot = {
      enabled: typeof parsed?.enabled === 'boolean' ? parsed.enabled : defaultEnabled,
      preset: typeof parsed?.preset === 'string' ? parsed.preset : 'Flat',
      bands,
    };
    applyNative(snapshot);
    return snapshot;
  } catch {
    applyNative(FLAT);
    return { ...FLAT };
  }
}

export async function saveEq(snapshot: EqSnapshot): Promise<void> {
  applyNative(snapshot);
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(snapshot));
  } catch {
    /* storage full — in-memory state still applied */
  }
}

export const clampGain = (gain: number): number =>
  Math.min(EQ_GAIN_MAX, Math.max(EQ_GAIN_MIN, Math.round(gain)));

export function matchPreset(bands: number[]): string {
  const hit = EQ_PRESETS.find(
    (preset) => preset.bands.length === bands.length && preset.bands.every((v, i) => v === bands[i]),
  );
  return hit?.name ?? 'Custom';
}
