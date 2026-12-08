import { describe, expect, it } from 'vitest';
import { computePrayerTimes, prayerMethods, prayerNames } from '../apps/mobile-rn/src/prayerTimes';
import { computePrayerTimes as desktopPrayerTimes } from '../apps/desktop/src/services/worship';

describe('mobile prayer calculations', () => {
  it('matches desktop calculations for the same location, date, method and madhab', () => {
    const date = new Date(2026, 5, 15, 12);
    for (const [latitude, longitude] of [[25.3176, 82.9739], [51.5074, -0.1278], [21.3891, 39.8579]]) {
      for (const { id: method } of prayerMethods) {
        for (const madhab of ['hanafi', 'shafi'] as const) {
          const mobile = computePrayerTimes(latitude, longitude, date, method, madhab);
          const desktop = desktopPrayerTimes({ latitude, longitude, date, method, madhab });
          for (const name of prayerNames) expect(mobile[name]?.getTime()).toBe(desktop[name].getTime());
        }
      }
    }
  });

  it('changes the schedule for different days and locations and allows both Asr schools', () => {
    const day = new Date(2026, 5, 15, 12);
    const next = new Date(2026, 5, 16, 12);
    const first = computePrayerTimes(25.3176, 82.9739, day, 'Karachi', 'hanafi');
    expect(first.fajr?.getTime()).not.toBe(computePrayerTimes(25.3176, 82.9739, next, 'Karachi', 'hanafi').fajr?.getTime());
    expect(first.dhuhr?.getTime()).not.toBe(computePrayerTimes(51.5074, -0.1278, day, 'Karachi', 'hanafi').dhuhr?.getTime());
    expect(first.asr!.getTime()).toBeGreaterThan(computePrayerTimes(25.3176, 82.9739, day, 'Karachi', 'shafi').asr!.getTime());
  });

  it('does not turn uncomputable polar times into fabricated times', () => {
    const result = computePrayerTimes(90, 0, new Date(2026, 5, 15, 12), 'MuslimWorldLeague', 'hanafi');
    expect(result.fajr).toBeNull();
    expect(result.sunrise).toBeNull();
  });

  it('rejects invalid location or date', () => {
    expect(() => computePrayerTimes(91, 0, new Date(), 'Karachi', 'hanafi')).toThrow();
    expect(() => computePrayerTimes(0, NaN, new Date(), 'Karachi', 'hanafi')).toThrow();
    expect(() => computePrayerTimes(0, 0, new Date(NaN), 'Karachi', 'hanafi')).toThrow();
  });
});
