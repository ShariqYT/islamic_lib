import { describe, expect, it } from 'vitest';
import { computePrayerTimes, currentPrayerName, nextPrayer, prayerCivilDate, qiblaDirection, nextReminderFire, reminderIsDue } from '../apps/desktop/src/services/worship';
import { daylightProgress, prayerSkyPhase } from '../apps/desktop/src/services/prayer-sky';
const location = { latitude: 40.7128, longitude: -74.006, method: 'NorthAmerica' as const, madhab: 'hanafi' as const, timeZone: 'America/New_York' };
describe('desktop worship calculations', () => {
  it('uses the selected city’s civil date rather than the device date', () => {
    const instant = new Date('2026-06-02T02:00:00Z'); // June 1 in New York
    expect(prayerCivilDate(instant, location.timeZone).getDate()).toBe(1);
    const schedule = computePrayerTimes({ ...location, date: instant });
    const localDay = new Intl.DateTimeFormat('en-US', { timeZone: location.timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(schedule.dhuhr);
    expect(localDay.find((part) => part.type === 'day')?.value).toBe('1');
    expect(nextPrayer(location, instant)?.at.getTime()).toBeGreaterThan(instant.getTime());
  });
  it('recognizes the previous isha before fajr and safely handles unavailable polar times', () => {
    const instant = new Date('2026-06-01T07:00:00Z');
    const schedule = computePrayerTimes({ ...location, date: instant });
    expect(currentPrayerName(schedule, instant)).toBe('isha');
    const invalid = Object.fromEntries(Object.keys(schedule).map((key) => [key, new Date(NaN)])) as typeof schedule;
    expect(daylightProgress(instant, invalid, location.timeZone)).toBeNull();
    expect(() => prayerSkyPhase(instant, invalid, location.timeZone)).not.toThrow();
  });
  it('provides a sensible Qibla and respects weekly reminder days', () => {
    expect(qiblaDirection(25.3176, 82.9739)).toBeGreaterThan(250);
    expect(qiblaDirection(25.3176, 82.9739)).toBeLessThan(300);
    const reminder = { id: 'a', title: 'Friday', kind: 'QURAN', note: '', time: '10:00', days: [5], enabled: true };
    const friday = new Date(2026, 5, 5, 10, 0, 30);
    expect(reminderIsDue(reminder, friday)).toBe(true);
    expect(nextReminderFire(reminder, friday)?.getDate()).toBe(12);
    expect(reminderIsDue({ ...reminder, enabled: false }, friday)).toBe(false);
  });
});
