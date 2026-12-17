import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readPreferences, savePreferences } from './preferences';
let stored = '';
beforeEach(() => { stored = ''; vi.stubGlobal('localStorage', { getItem: () => stored || null, setItem: (_key: string, value: string) => { stored = value; } }); });
describe('preferences', () => {
  it('persists valid preferences', () => {
    const value = { city: 'london', translation: 'en' as const, reciter: 'ar.alafasy' as const, theme: 'forest' as const, prayerMethod: 'NorthAmerica' as const, madhab: 'shafi' as const };
    expect(savePreferences(value)).toBe(true); expect(readPreferences()).toEqual(value);
  });
  it('uses safe defaults for malformed or unknown values', () => {
    stored = JSON.stringify({ city: 'missing', translation: 'missing', reciter: 'missing' });
    expect(readPreferences()).toEqual({ city: 'kanpur', translation: 'en', reciter: 'ar.alafasy', theme: 'watermelon', prayerMethod: 'MuslimWorldLeague', madhab: 'hanafi' });
    stored = JSON.stringify({ prayerMethod: 'unknown', madhab: 'invalid' }); expect(readPreferences()).toMatchObject({ prayerMethod: 'MuslimWorldLeague', madhab: 'hanafi' });
    stored = JSON.stringify({ prayerMethod: 'city' }); expect(readPreferences().prayerMethod).toBe('city');
    stored = '{'; expect(readPreferences().translation).toBe('en');
  });
  it('reports storage failures', () => {
    vi.stubGlobal('localStorage', { setItem: () => { throw Error(); } });
    expect(savePreferences({ city: 'kanpur', translation: 'en', reciter: 'ar.alafasy', theme: 'watermelon', prayerMethod: 'city', madhab: 'hanafi' })).toBe(false);
  });
});

describe('device-controlled volume', () => {
  it('ignores old in-app volume settings after upgrade', async () => {
    const { readPlayerPreferences, defaultPlayerPreferences } = await import('./player-preferences');
    stored = JSON.stringify({ volume: 17 });
    expect(readPlayerPreferences().volume).toBe(100);
    expect(defaultPlayerPreferences.volume).toBe(100);
  });
});

describe('retired mobile visualizer preferences', () => {
  it('ignores old visualizer settings without losing playback preferences', async () => {
    const { readPlayerPreferences } = await import('./player-preferences');
    stored = JSON.stringify({ visualizerMode: 'Halo', visualizerFps: 120, visualizerQuality: 'high', speed: 1.25, shuffle: true });
    const restored = readPlayerPreferences();
    expect(restored.speed).toBe(1.25);
    expect(restored.shuffle).toBe(true);
    expect(restored).not.toHaveProperty('visualizerMode');
  });
});
