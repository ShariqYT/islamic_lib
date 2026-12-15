import type { PrayerSchedule } from './worship';

export type SkyPhase = 'sunrise' | 'day' | 'sunset' | 'night' | 'midnight';

function minutesAt(date: Date, timeZone: string): number {
  if (!Number.isFinite(date.getTime())) return NaN;
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  return Number(parts.find((part) => part.type === 'hour')?.value) * 60 + Number(parts.find((part) => part.type === 'minute')?.value);
}

/** Use the selected location's clock and solar times, not the device's clock. */
export function prayerSkyPhase(now: Date, schedule: PrayerSchedule, timeZone: string): SkyPhase {
  const minute = minutesAt(now, timeZone);
  const sunrise = minutesAt(schedule.sunrise, timeZone);
  const sunset = minutesAt(schedule.maghrib, timeZone);
  // A fixed twilight window keeps transitions predictable; it is not a weather forecast.
  if (Number.isFinite(sunrise) && Math.abs(minute - sunrise) <= 45) return 'sunrise';
  if (Number.isFinite(sunset) && Math.abs(minute - sunset) <= 45) return 'sunset';
  if (Number.isFinite(sunrise) && Number.isFinite(sunset) && minute > sunrise && minute < sunset) return 'day';
  return minute < 180 || minute >= 1380 ? 'midnight' : 'night';
}

/** Approximate visual progress through daylight; this is not a solar-position calculation. */
export function daylightProgress(now: Date, schedule: PrayerSchedule, timeZone: string): number | null {
  const current = minutesAt(now, timeZone);
  const sunrise = minutesAt(schedule.sunrise, timeZone);
  const sunset = minutesAt(schedule.maghrib, timeZone);
  if (!Number.isFinite(current) || !Number.isFinite(sunrise) || !Number.isFinite(sunset) || sunset <= sunrise || current < sunrise || current > sunset) return null;
  return (current - sunrise) / (sunset - sunrise);
}

