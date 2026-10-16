import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes, Qibla } from "adhan";

/**
 * Prayer-time calculation, done entirely in the browser from coordinates — no location leaves the device.
 * Only Sunni calculation authorities are offered, and Asr defaults to the Hanafi time (shadow twice an
 * object's length) everywhere; listeners who follow another school can switch Asr in the prayer settings.
 */

export const prayerMethods = [
  { id: "MuslimWorldLeague", label: "Muslim World League" },
  { id: "Karachi", label: "University of Islamic Sciences, Karachi" },
  { id: "UmmAlQura", label: "Umm al-Qura University, Makkah" },
  { id: "Egyptian", label: "Egyptian General Authority of Survey" },
  { id: "NorthAmerica", label: "Islamic Society of North America" },
  { id: "MoonsightingCommittee", label: "Moonsighting Committee Worldwide" },
  { id: "Dubai", label: "Dubai (UAE)" },
  { id: "Qatar", label: "Qatar" },
  { id: "Kuwait", label: "Kuwait" },
  { id: "Singapore", label: "Singapore, Malaysia and Indonesia" },
  { id: "Turkey", label: "Diyanet İşleri (Turkey)" },
] as const;

export type PrayerMethodId = (typeof prayerMethods)[number]["id"];
export type AsrMadhab = "shafi" | "hanafi";
export const prayerNames = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"] as const;
export type PrayerName = (typeof prayerNames)[number];
/** Sunrise is shown for reference but is not a prayer, so it never gets an alert. */
export const alertablePrayers = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const satisfies readonly PrayerName[];

export const prayerLabels: Record<PrayerName, { label: string; arabic: string }> = {
  fajr: { label: "Fajr", arabic: "الفجر" },
  sunrise: { label: "Sunrise", arabic: "الشروق" },
  dhuhr: { label: "Dhuhr", arabic: "الظهر" },
  asr: { label: "Asr", arabic: "العصر" },
  maghrib: { label: "Maghrib", arabic: "المغرب" },
  isha: { label: "Isha", arabic: "العشاء" },
};

export type PrayerPlace = { id: string; label: string; latitude: number; longitude: number; timeZone: string; method: PrayerMethodId; madhab: AsrMadhab };

/** Starting points for people who prefer not to share their location. */
export const prayerPlaces: PrayerPlace[] = [
  { id: "kanpur", label: "Kanpur, India", latitude: 26.4499, longitude: 80.3319, timeZone: "Asia/Kolkata", method: "Karachi", madhab: "hanafi" },
  { id: "lucknow", label: "Lucknow, India", latitude: 26.8467, longitude: 80.9462, timeZone: "Asia/Kolkata", method: "Karachi", madhab: "hanafi" },
  { id: "delhi", label: "New Delhi, India", latitude: 28.6139, longitude: 77.209, timeZone: "Asia/Kolkata", method: "Karachi", madhab: "hanafi" },
  { id: "mumbai", label: "Mumbai, India", latitude: 19.076, longitude: 72.8777, timeZone: "Asia/Kolkata", method: "Karachi", madhab: "hanafi" },
  { id: "hyderabad", label: "Hyderabad, India", latitude: 17.385, longitude: 78.4867, timeZone: "Asia/Kolkata", method: "Karachi", madhab: "hanafi" },
  { id: "kolkata", label: "Kolkata, India", latitude: 22.5726, longitude: 88.3639, timeZone: "Asia/Kolkata", method: "Karachi", madhab: "hanafi" },
  { id: "karachi", label: "Karachi, Pakistan", latitude: 24.8607, longitude: 67.0011, timeZone: "Asia/Karachi", method: "Karachi", madhab: "hanafi" },
  { id: "lahore", label: "Lahore, Pakistan", latitude: 31.5204, longitude: 74.3587, timeZone: "Asia/Karachi", method: "Karachi", madhab: "hanafi" },
  { id: "dhaka", label: "Dhaka, Bangladesh", latitude: 23.8103, longitude: 90.4125, timeZone: "Asia/Dhaka", method: "Karachi", madhab: "hanafi" },
  { id: "makkah", label: "Makkah, Saudi Arabia", latitude: 21.3891, longitude: 39.8579, timeZone: "Asia/Riyadh", method: "UmmAlQura", madhab: "hanafi" },
  { id: "madinah", label: "Madinah, Saudi Arabia", latitude: 24.5247, longitude: 39.5692, timeZone: "Asia/Riyadh", method: "UmmAlQura", madhab: "hanafi" },
  { id: "dubai", label: "Dubai, UAE", latitude: 25.2048, longitude: 55.2708, timeZone: "Asia/Dubai", method: "Dubai", madhab: "hanafi" },
  { id: "istanbul", label: "Istanbul, Türkiye", latitude: 41.0082, longitude: 28.9784, timeZone: "Europe/Istanbul", method: "Turkey", madhab: "hanafi" },
  { id: "cairo", label: "Cairo, Egypt", latitude: 30.0444, longitude: 31.2357, timeZone: "Africa/Cairo", method: "Egyptian", madhab: "hanafi" },
  { id: "kuala-lumpur", label: "Kuala Lumpur, Malaysia", latitude: 3.139, longitude: 101.6869, timeZone: "Asia/Kuala_Lumpur", method: "Singapore", madhab: "hanafi" },
  { id: "jakarta", label: "Jakarta, Indonesia", latitude: -6.2088, longitude: 106.8456, timeZone: "Asia/Jakarta", method: "Singapore", madhab: "hanafi" },
  { id: "london", label: "London, United Kingdom", latitude: 51.5074, longitude: -0.1278, timeZone: "Europe/London", method: "MoonsightingCommittee", madhab: "hanafi" },
  { id: "new-york", label: "New York, United States", latitude: 40.7128, longitude: -74.006, timeZone: "America/New_York", method: "NorthAmerica", madhab: "hanafi" },
  { id: "toronto", label: "Toronto, Canada", latitude: 43.6532, longitude: -79.3832, timeZone: "America/Toronto", method: "NorthAmerica", madhab: "hanafi" },
];

export type PrayerSchedule = Record<PrayerName, Date>;

/**
 * Prayer times for the calendar day of `date` at the given place. High latitudes fall back to the
 * "seventh of the night" rule so Fajr and Isha always exist.
 */
export function computePrayerTimes(input: { latitude: number; longitude: number; method: PrayerMethodId; madhab: AsrMadhab; date: Date }): PrayerSchedule {
  const parameters = CalculationMethod[input.method]();
  parameters.madhab = input.madhab === "hanafi" ? Madhab.Hanafi : Madhab.Shafi;
  if (Math.abs(input.latitude) > 48) parameters.highLatitudeRule = HighLatitudeRule.SeventhOfTheNight;
  const times = new PrayerTimes(new Coordinates(input.latitude, input.longitude), input.date, parameters);
  return { fajr: times.fajr, sunrise: times.sunrise, dhuhr: times.dhuhr, asr: times.asr, maghrib: times.maghrib, isha: times.isha };
}

/** The next prayer (sunrise excluded) after `now`, looking into tomorrow after Isha. */
export function nextPrayer(input: { latitude: number; longitude: number; method: PrayerMethodId; madhab: AsrMadhab }, now: Date) {
  for (const offset of [0, 1]) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
    const schedule = computePrayerTimes({ ...input, date: day });
    for (const name of alertablePrayers) {
      if (schedule[name].getTime() > now.getTime()) return { name, at: schedule[name] };
    }
  }
  return null;
}

/** Direction of the Kaaba in degrees clockwise from true north. */
export function qiblaDirection(latitude: number, longitude: number) {
  return Qibla(new Coordinates(latitude, longitude));
}

export function isPrayerMethod(value: unknown): value is PrayerMethodId {
  return typeof value === "string" && prayerMethods.some((method) => method.id === value);
}
