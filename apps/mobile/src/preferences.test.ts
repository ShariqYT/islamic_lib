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

describe('display frame rates', () => {
  it('offers only frame rates supported by the measured display', async () => {
    const { fpsOptionsForDisplay, effectiveVisualizerFps } = await import('./player-preferences');
    expect(fpsOptionsForDisplay(60).map((option) => option.value)).toEqual(['15', '30', '60']);
    expect(fpsOptionsForDisplay(120).at(-1)?.value).toBe('120');
    expect(effectiveVisualizerFps(144, 60)).toBe('auto');
    expect(effectiveVisualizerFps(30, 60)).toBe(30);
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

describe('efficient mobile visualization', () => {
  it('migrates previously selected detail modes to efficient', async () => {
    const { readPlayerPreferences, defaultPlayerPreferences } = await import('./player-preferences');
    for (const visualizerQuality of ['high', 'balanced', 'efficient']) {
      stored = JSON.stringify({ visualizerQuality });
      expect(readPlayerPreferences().visualizerQuality).toBe('efficient');
    }
    expect(defaultPlayerPreferences.visualizerQuality).toBe('efficient');
  });
});
