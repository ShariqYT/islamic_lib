import { describe, expect, it } from 'vitest';
import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes } from 'adhan';
import { computePrayerTimes, prayerMethods, prayerNames } from '../apps/desktop/src/services/worship';

describe('Android shared prayer calculations', () => {
  it('matches adhan for supported methods and Asr schools', () => {
    const date = new Date(2026, 5, 15, 12);
    for (const [latitude, longitude] of [[25.3176, 82.9739], [51.5074, -0.1278], [21.3891, 39.8579]]) {
      for (const { id: method } of prayerMethods) for (const madhab of ['hanafi', 'shafi'] as const) {
        const params = CalculationMethod[method]();
        params.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
        if (Math.abs(latitude) > 48) params.highLatitudeRule = HighLatitudeRule.SeventhOfTheNight;
        const expected = new PrayerTimes(new Coordinates(latitude, longitude), date, params);
        const result = computePrayerTimes({ latitude, longitude, date, method, madhab });
        for (const name of prayerNames) expect(result[name].getTime()).toBe(expected[name].getTime());
      }
    }
  });
  it('reflects the selected day, place and Asr school', () => {
    const input = { latitude: 25.3176, longitude: 82.9739, date: new Date(2026, 5, 15, 12), method: 'Karachi' as const, madhab: 'hanafi' as const };
    const first = computePrayerTimes(input);
    expect(first.fajr.getTime()).not.toBe(computePrayerTimes({ ...input, date: new Date(2026, 5, 16, 12) }).fajr.getTime());
    expect(first.dhuhr.getTime()).not.toBe(computePrayerTimes({ ...input, latitude: 51.5074, longitude: -0.1278 }).dhuhr.getTime());
    expect(first.asr.getTime()).toBeGreaterThan(computePrayerTimes({ ...input, madhab: 'shafi' }).asr.getTime());
  });
});
