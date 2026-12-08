import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes } from 'adhan';

// Keep the calculation choices consistent with the desktop app.
export const prayerMethods = [
  { id: 'MuslimWorldLeague', label: 'Muslim World League' },
  { id: 'Karachi', label: 'Karachi' },
  { id: 'UmmAlQura', label: 'Umm al-Qura' },
  { id: 'Egyptian', label: 'Egyptian' },
  { id: 'NorthAmerica', label: 'North America' },
  { id: 'MoonsightingCommittee', label: 'Moonsighting Committee' },
  { id: 'Dubai', label: 'Dubai' },
  { id: 'Qatar', label: 'Qatar' },
  { id: 'Kuwait', label: 'Kuwait' },
  { id: 'Singapore', label: 'Singapore' },
  { id: 'Turkey', label: 'Turkey' },
] as const;
export type PrayerMethod = typeof prayerMethods[number]['id'];
export type PrayerMadhab = 'hanafi' | 'shafi';
export const prayerNames = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type PrayerName = typeof prayerNames[number];

export function computePrayerTimes(latitude: number, longitude: number, date: Date, method: PrayerMethod, madhab: PrayerMadhab): Record<PrayerName, Date | null> {
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180 || !Number.isFinite(date.getTime())) {
    throw new Error('Invalid coordinates or date');
  }
  const params = CalculationMethod[method]();
  params.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  if (Math.abs(latitude) > 48) params.highLatitudeRule = HighLatitudeRule.SeventhOfTheNight;
  const times = new PrayerTimes(new Coordinates(latitude, longitude), date, params);
  return Object.fromEntries(prayerNames.map(name => {
    const value = times[name];
    return [name, value instanceof Date && Number.isFinite(value.getTime()) ? value : null];
  })) as Record<PrayerName, Date | null>;
}
