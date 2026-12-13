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
    expect(readPreferences()).toEqual({ city: 'kanpur', translation: 'en', reciter: 'ar.alafasy', theme: 'watermelon', prayerMethod: 'city', madhab: 'hanafi' });
    stored = JSON.stringify({ prayerMethod: 'unknown', madhab: 'invalid' }); expect(readPreferences()).toMatchObject({ prayerMethod: 'city', madhab: 'hanafi' });
    stored = '{'; expect(readPreferences().translation).toBe('en');
  });
  it('reports storage failures', () => {
    vi.stubGlobal('localStorage', { setItem: () => { throw Error(); } });
    expect(savePreferences({ city: 'kanpur', translation: 'en', reciter: 'ar.alafasy', theme: 'watermelon', prayerMethod: 'city', madhab: 'hanafi' })).toBe(false);
  });
});
