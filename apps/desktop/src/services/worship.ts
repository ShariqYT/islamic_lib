import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes, Qibla } from "adhan";
import type { LocalReminder } from "../types";

/**
 * Prayer, Hijri and remembrance helpers for the desktop app — the same rules
 * the website uses in `/reminders`: prayer times computed on-device with the
 * `adhan` library, Sunni calculation authorities only, Asr defaulting to the
 * Hanafi school, and Umm al-Qura Hijri dates from the platform calendar.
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
export const alertablePrayers = ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const satisfies readonly PrayerName[];
export const prayerLabels: Record<PrayerName, { label: string; arabic: string }> = {
  fajr: { label: "Fajr", arabic: "الفجر" },
  sunrise: { label: "Sunrise", arabic: "الشروق" },
  dhuhr: { label: "Dhuhr", arabic: "الظهر" },
  asr: { label: "Asr", arabic: "العصر" },
  maghrib: { label: "Maghrib", arabic: "المغرب" },
  isha: { label: "Isha", arabic: "العشاء" },
};

export type PrayerPlace = {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  timeZone: string;
  method: PrayerMethodId;
  madhab: AsrMadhab;
};

/** Starting points for people who prefer not to share their location (same list as the website). */
export const prayerPlaces: PrayerPlace[] = [
  { id: "kanpur", label: "Kanpur, Uttar Pradesh, India", latitude: 26.4499, longitude: 80.3319, timeZone: "Asia/Kolkata", method: "Karachi", madhab: "hanafi" },
  { id: "lucknow", label: "Lucknow, Uttar Pradesh, India", latitude: 26.8467, longitude: 80.9462, timeZone: "Asia/Kolkata", method: "Karachi", madhab: "hanafi" },
  { id: "varanasi", label: "Varanasi, Uttar Pradesh, India", latitude: 25.3176, longitude: 82.9739, timeZone: "Asia/Kolkata", method: "Karachi", madhab: "hanafi" },
  { id: "delhi", label: "New Delhi, Delhi, India", latitude: 28.6139, longitude: 77.209, timeZone: "Asia/Kolkata", method: "Karachi", madhab: "hanafi" },
  { id: "mumbai", label: "Mumbai, Maharashtra, India", latitude: 19.076, longitude: 72.8777, timeZone: "Asia/Kolkata", method: "Karachi", madhab: "hanafi" },
  { id: "hyderabad", label: "Hyderabad, Telangana, India", latitude: 17.385, longitude: 78.4867, timeZone: "Asia/Kolkata", method: "Karachi", madhab: "hanafi" },
  { id: "kolkata", label: "Kolkata, West Bengal, India", latitude: 22.5726, longitude: 88.3639, timeZone: "Asia/Kolkata", method: "Karachi", madhab: "hanafi" },
  { id: "karachi", label: "Karachi, Sindh, Pakistan", latitude: 24.8607, longitude: 67.0011, timeZone: "Asia/Karachi", method: "Karachi", madhab: "hanafi" },
  { id: "lahore", label: "Lahore, Punjab, Pakistan", latitude: 31.5204, longitude: 74.3587, timeZone: "Asia/Karachi", method: "Karachi", madhab: "hanafi" },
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

const EXTRA_KNOWN_CITIES: Array<{ label: string; latitude: number; longitude: number }> = [
  ...prayerPlaces.map((p) => ({ label: p.label, latitude: p.latitude, longitude: p.longitude })),
  { label: "Prayagraj, Uttar Pradesh, India", latitude: 25.4358, longitude: 81.8463 },
  { label: "Agra, Uttar Pradesh, India", latitude: 27.1767, longitude: 78.0081 },
  { label: "Aligarh, Uttar Pradesh, India", latitude: 27.8974, longitude: 78.088 },
  { label: "Bareilly, Uttar Pradesh, India", latitude: 28.367, longitude: 79.4304 },
  { label: "Gorakhpur, Uttar Pradesh, India", latitude: 26.7606, longitude: 83.3732 },
  { label: "Meerut, Uttar Pradesh, India", latitude: 28.9845, longitude: 77.7064 },
  { label: "Moradabad, Uttar Pradesh, India", latitude: 28.8386, longitude: 78.7733 },
  { label: "Noida, Uttar Pradesh, India", latitude: 28.5355, longitude: 77.391 },
  { label: "Ghaziabad, Uttar Pradesh, India", latitude: 28.6692, longitude: 77.4538 },
  { label: "Patna, Bihar, India", latitude: 25.5941, longitude: 85.1376 },
  { label: "Bhopal, Madhya Pradesh, India", latitude: 23.2599, longitude: 77.4126 },
  { label: "Indore, Madhya Pradesh, India", latitude: 22.7196, longitude: 75.8577 },
  { label: "Jaipur, Rajasthan, India", latitude: 26.9124, longitude: 75.7873 },
  { label: "Ahmedabad, Gujarat, India", latitude: 23.0225, longitude: 72.5714 },
  { label: "Surat, Gujarat, India", latitude: 21.1702, longitude: 72.8311 },
  { label: "Pune, Maharashtra, India", latitude: 18.5204, longitude: 73.8567 },
  { label: "Bengaluru, Karnataka, India", latitude: 12.9716, longitude: 77.5946 },
  { label: "Chennai, Tamil Nadu, India", latitude: 13.0827, longitude: 80.2707 },
  { label: "Kochi, Kerala, India", latitude: 9.9312, longitude: 76.2673 },
  { label: "Kozhikode, Kerala, India", latitude: 11.2588, longitude: 75.7804 },
  { label: "Srinagar, Jammu & Kashmir, India", latitude: 34.0837, longitude: 74.7973 },
  { label: "Islamabad, Pakistan", latitude: 33.6844, longitude: 73.0479 },
  { label: "Riyadh, Saudi Arabia", latitude: 24.7136, longitude: 46.6753 },
  { label: "Jeddah, Saudi Arabia", latitude: 21.4858, longitude: 39.1925 },
  { label: "Doha, Qatar", latitude: 25.2854, longitude: 51.531 },
  { label: "Abu Dhabi, UAE", latitude: 24.4539, longitude: 54.3773 },
  { label: "Amman, Jordan", latitude: 31.9454, longitude: 35.9284 },
  { label: "Birmingham, United Kingdom", latitude: 52.4862, longitude: -1.8904 },
  { label: "Manchester, United Kingdom", latitude: 53.4808, longitude: -2.2426 },
  { label: "Chicago, United States", latitude: 41.8781, longitude: -87.6298 },
  { label: "Houston, United States", latitude: 29.7604, longitude: -95.3698 },
  { label: "Los Angeles, United States", latitude: 34.0522, longitude: -118.2437 },
  { label: "Sydney, Australia", latitude: -33.8688, longitude: 151.2093 },
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function nearestKnownPlaceLabel(latitude: number, longitude: number): string {
  let best = EXTRA_KNOWN_CITIES[0]!;
  let bestDist = Infinity;
  for (const candidate of EXTRA_KNOWN_CITIES) {
    const d = haversineKm(latitude, longitude, candidate.latitude, candidate.longitude);
    if (d < bestDist) {
      bestDist = d;
      best = candidate;
    }
  }
  if (bestDist <= 45) return best.label;
  if (bestDist <= 180) return `Near ${best.label}`;
  const ns = latitude >= 0 ? "N" : "S";
  const ew = longitude >= 0 ? "E" : "W";
  const tzCity = Intl.DateTimeFormat().resolvedOptions().timeZone.split("/").pop()?.replace(/_/g, " ");
  return tzCity
    ? `${tzCity} (${Math.abs(latitude).toFixed(2)}°${ns}, ${Math.abs(longitude).toFixed(2)}°${ew})`
    : `${Math.abs(latitude).toFixed(2)}°${ns}, ${Math.abs(longitude).toFixed(2)}°${ew}`;
}

export async function resolvePlaceLabelFromCoords(
  latitude: number,
  longitude: number,
): Promise<string> {
  // 1. Try BigDataCloud client reverse geocoding
  try {
    const response = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
    );
    if (response.ok) {
      const info = (await response.json()) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
        countryName?: string;
      };
      const parts = [info.city || info.locality, info.principalSubdivision, info.countryName]
        .map((part) => part?.trim())
        .filter((part): part is string => Boolean(part));
      const deduped = parts.filter((p, i) => parts.indexOf(p) === i);
      if (deduped.length > 0) return deduped.join(", ");
    }
  } catch {
    /* fall through */
  }
  // 2. Try OpenStreetMap Nominatim reverse geocoding
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&accept-language=en`,
    );
    if (response.ok) {
      const data = (await response.json()) as {
        address?: {
          city?: string;
          town?: string;
          village?: string;
          county?: string;
          state_district?: string;
          state?: string;
          country?: string;
        };
      };
      const addr = data.address;
      if (addr) {
        const locality = addr.city || addr.town || addr.village || addr.county || addr.state_district;
        const parts = [locality, addr.state, addr.country]
          .map((p) => p?.trim())
          .filter((p): p is string => Boolean(p));
        const deduped = parts.filter((p, i) => parts.indexOf(p) === i);
        if (deduped.length > 0) return deduped.join(", ");
      }
    }
  } catch {
    /* fall through */
  }
  // 3. Offline deterministic fallback using nearest known city / timezone
  return nearestKnownPlaceLabel(latitude, longitude);
}

/** Adhan reads local Date fields; construct those fields from the chosen place's civil date. */
export function prayerCivilDate(instant: Date, timeZone?: string, offset = 0): Date {
  if (!timeZone) return new Date(instant.getFullYear(), instant.getMonth(), instant.getDate() + offset, 12);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(instant);
  const read = (key: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === key)?.value);
  return new Date(read("year"), read("month") - 1, read("day") + offset, 12);
}

export function computePrayerTimes(input: {
  latitude: number;
  longitude: number;
  method: PrayerMethodId;
  madhab: AsrMadhab;
  date: Date;
  timeZone?: string;
}): PrayerSchedule {
  const parameters = CalculationMethod[input.method]();
  parameters.madhab = input.madhab === "hanafi" ? Madhab.Hanafi : Madhab.Shafi;
  if (Math.abs(input.latitude) > 48) parameters.highLatitudeRule = HighLatitudeRule.SeventhOfTheNight;
  const times = new PrayerTimes(new Coordinates(input.latitude, input.longitude), prayerCivilDate(input.date, input.timeZone), parameters);
  return { fajr: times.fajr, sunrise: times.sunrise, dhuhr: times.dhuhr, asr: times.asr, maghrib: times.maghrib, isha: times.isha };
}

export function nextPrayer(
  input: { latitude: number; longitude: number; method: PrayerMethodId; madhab: AsrMadhab; timeZone?: string },
  now: Date,
): { name: PrayerName; at: Date } | null {
  for (const offset of [0, 1]) {
    const day = prayerCivilDate(now, input.timeZone, offset);
    // The constructed date already represents the target civil day.
    const schedule = computePrayerTimes({ ...input, timeZone: undefined, date: day });
    for (const name of alertablePrayers) {
      if (schedule[name].getTime() > now.getTime()) return { name, at: schedule[name] };
    }
  }
  return null;
}

export function currentPrayerName(schedule: PrayerSchedule, now: Date): PrayerName | null {
  const order: PrayerName[] = ["isha", "maghrib", "asr", "dhuhr", "sunrise", "fajr"];
  for (const name of order) {
    if (now.getTime() >= schedule[name].getTime()) return name;
  }
  return Number.isFinite(schedule.fajr.getTime()) && now < schedule.fajr ? "isha" : null;
}

/** Direction of the Kaaba in degrees clockwise from true north. */
export function qiblaDirection(latitude: number, longitude: number): number {
  return Qibla(new Coordinates(latitude, longitude));
}

const KAABA = { latitude: 21.422487, longitude: 39.826206 };
const compassPoints = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export function compassPoint(bearing: number): string {
  const normalized = ((bearing % 360) + 360) % 360;
  return compassPoints[Math.round(normalized / 22.5) % 16]!;
}
export function distanceToKaabaKm(latitude: number, longitude: number): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const deltaLatitude = radians(KAABA.latitude - latitude);
  const deltaLongitude = radians(KAABA.longitude - longitude);
  const a =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(radians(latitude)) * Math.cos(radians(KAABA.latitude)) * Math.sin(deltaLongitude / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function isPrayerMethod(value: unknown): value is PrayerMethodId {
  return typeof value === "string" && prayerMethods.some((m) => m.id === value);
}

export function formatClockTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Hijri calendar (Umm al-Qura via the platform calendar — same as the website)
// ---------------------------------------------------------------------------

export type HijriDate = { day: number; month: number; year: number };
export const hijriMonths = [
  { name: "Muharram", arabic: "محرّم" },
  { name: "Safar", arabic: "صفر" },
  { name: "Rabi' al-Awwal", arabic: "ربيع الأول" },
  { name: "Rabi' al-Thani", arabic: "ربيع الآخر" },
  { name: "Jumada al-Ula", arabic: "جمادى الأولى" },
  { name: "Jumada al-Akhirah", arabic: "جمادى الآخرة" },
  { name: "Rajab", arabic: "رجب" },
  { name: "Sha'ban", arabic: "شعبان" },
  { name: "Ramadan", arabic: "رمضان" },
  { name: "Shawwal", arabic: "شوّال" },
  { name: "Dhu al-Qa'dah", arabic: "ذو القعدة" },
  { name: "Dhu al-Hijjah", arabic: "ذو الحجّة" },
] as const;

const hijriFormatters = new Map<string, Intl.DateTimeFormat>();
function hijriFormatterFor(timeZone?: string): Intl.DateTimeFormat {
  const key = timeZone ?? "";
  let formatter = hijriFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      ...(timeZone ? { timeZone } : {}),
    });
    hijriFormatters.set(key, formatter);
  }
  return formatter;
}
export function toHijri(date: Date, timeZone?: string): HijriDate {
  const parts = hijriFormatterFor(timeZone).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value ?? NaN);
  return { day: read("day"), month: read("month"), year: read("year") };
}
export function formatHijri(date: HijriDate, style: "long" | "arabic" = "long"): string {
  const month = hijriMonths[date.month - 1];
  if (!month) return "";
  if (style === "arabic") return `${date.day.toLocaleString("ar-SA")} ${month.arabic} ${date.year.toLocaleString("ar-SA", { useGrouping: false })} هـ`;
  return `${date.day} ${month.name} ${date.year} AH`;
}
function dayAfter(from: Date, offset: number): Date {
  return new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset, 12);
}
export function nextHijriOccurrence(month: number, day: number, from: Date, timeZone?: string): Date | null {
  for (let offset = 0; offset <= 400; offset += 1) {
    const candidate = dayAfter(from, offset);
    const hijri = toHijri(candidate, timeZone);
    if (hijri.month === month && hijri.day === day) return candidate;
  }
  return null;
}

export type IslamicEvent = { id: string; title: string; detail: string; month: number; day: number };
export const islamicEvents: IslamicEvent[] = [
  { id: "new-year", title: "Islamic New Year", detail: "1 Muharram — the Hijri year begins.", month: 1, day: 1 },
  { id: "ashura", title: "Day of Ashura", detail: "10 Muharram — a recommended day of fasting.", month: 1, day: 10 },
  { id: "mawlid", title: "Mawlid an-Nabi ﷺ", detail: "12 Rabi' al-Awwal — the blessed birth of the Prophet Muhammad ﷺ, remembered with salawat and nasheeds.", month: 3, day: 12 },
  { id: "isra-miraj", title: "Al-Isra' wal-Mi'raj", detail: "27 Rajab — the Night Journey and Ascension, as commonly commemorated.", month: 7, day: 27 },
  { id: "mid-shaban", title: "Laylat al-Bara'ah (Shab-e-Barat)", detail: "15 Sha'ban — the night of the middle of Sha'ban, spent in worship and seeking forgiveness.", month: 8, day: 15 },
  { id: "ramadan", title: "Ramadan begins", detail: "1 Ramadan — the month of fasting starts.", month: 9, day: 1 },
  { id: "last-ten", title: "The last ten nights", detail: "From the night before 21 Ramadan — seek Laylat al-Qadr.", month: 9, day: 21 },
  { id: "eid-al-fitr", title: "Eid al-Fitr", detail: "1 Shawwal — the celebration that ends Ramadan.", month: 10, day: 1 },
  { id: "arafah", title: "Day of Arafah", detail: "9 Dhu al-Hijjah — the heart of Hajj, a day of fasting for those not on pilgrimage. The Takbir of Tashriq begins after Fajr.", month: 12, day: 9 },
  { id: "eid-al-adha", title: "Eid al-Adha", detail: "10 Dhu al-Hijjah — the festival of sacrifice.", month: 12, day: 10 },
];

export function upcomingIslamicEvents(from: Date, timeZone?: string): (IslamicEvent & { date: Date })[] {
  return islamicEvents
    .map((event) => ({ ...event, date: nextHijriOccurrence(event.month, event.day, from, timeZone) }))
    .filter((event): event is IslamicEvent & { date: Date } => event.date !== null)
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}

export type Season =
  | { kind: "ramadan"; day: number; daysLeft: number }
  | { kind: "eid-al-fitr"; day: number }
  | { kind: "dhul-hijjah"; day: number }
  | { kind: "eid-al-adha"; day: number }
  | { kind: "none" };
export function currentSeason(date: HijriDate): Season {
  if (date.month === 9) return { kind: "ramadan", day: date.day, daysLeft: Math.max(0, 30 - date.day) };
  if (date.month === 10 && date.day <= 3) return { kind: "eid-al-fitr", day: date.day };
  if (date.month === 12 && date.day >= 10 && date.day <= 13) return { kind: "eid-al-adha", day: date.day - 9 };
  if (date.month === 12 && date.day <= 9) return { kind: "dhul-hijjah", day: date.day };
  return { kind: "none" };
}

// ---------------------------------------------------------------------------
// Dhikr presets
// ---------------------------------------------------------------------------

export type DhikrPreset = { id: string; arabic: string; transliteration: string; meaning: string; target: number };
export const dhikrPresets: DhikrPreset[] = [
  { id: "subhanallah", arabic: "سُبْحَانَ ٱللَّهِ", transliteration: "SubhanAllah", meaning: "Glory be to Allah", target: 33 },
  { id: "alhamdulillah", arabic: "ٱلْحَمْدُ لِلَّهِ", transliteration: "Alhamdulillah", meaning: "All praise is for Allah", target: 33 },
  { id: "allahu-akbar", arabic: "ٱللَّهُ أَكْبَرُ", transliteration: "Allahu Akbar", meaning: "Allah is the Greatest", target: 33 },
  { id: "tahlil", arabic: "لَا إِلَٰهَ إِلَّا ٱللَّهُ", transliteration: "La ilaha illallah", meaning: "There is no god but Allah", target: 100 },
  { id: "istighfar", arabic: "أَسْتَغْفِرُ ٱللَّهَ", transliteration: "Astaghfirullah", meaning: "I seek Allah's forgiveness", target: 100 },
  { id: "salawat", arabic: "ٱللَّٰهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ", transliteration: "Allahumma salli 'ala Muhammad", meaning: "O Allah, bless Muhammad ﷺ", target: 100 },
  { id: "hasbunallah", arabic: "حَسْبُنَا ٱللَّهُ وَنِعْمَ ٱلْوَكِيلُ", transliteration: "Hasbunallahu wa ni'mal wakeel", meaning: "Allah is sufficient for us, and He is the best Disposer of affairs", target: 100 },
];

// ---------------------------------------------------------------------------
// Local reminders (fire while the app is open; synced copies also notify
// through the account reminder service when signed in)
// ---------------------------------------------------------------------------

export const reminderKinds = ["QURAN", "DHIKR", "NASHEED", "DUA", "CUSTOM"] as const;
export const reminderPresets: { title: string; kind: string; time: string; days: number[]; note: string }[] = [
  { title: "Morning adhkar", kind: "DHIKR", time: "06:00", days: [], note: "Start the day with remembrance." },
  { title: "Daily Qur'an reading", kind: "QURAN", time: "21:00", days: [], note: "Pick up where you left off — even a few verses." },
  { title: "Surah Al-Kahf", kind: "QURAN", time: "10:00", days: [5], note: "Read Surah Al-Kahf on Friday." },
  { title: "Evening adhkar", kind: "DHIKR", time: "18:30", days: [], note: "Wind down with the evening remembrances." },
  { title: "A nasheed break", kind: "NASHEED", time: "13:00", days: [1, 2, 3, 4, 5], note: "Take five minutes for a calming nasheed." },
];

export function reminderIsDue(reminder: LocalReminder, now: Date): boolean {
  if (!reminder.enabled) return false;
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  if (reminder.time !== `${hh}:${mm}`) return false;
  return reminder.days.length === 0 || reminder.days.includes(now.getDay());
}

export function nextReminderFire(reminder: LocalReminder, from: Date): Date | null {
  if (!reminder.enabled) return null;
  const [h, m] = reminder.time.split(":").map(Number);
  for (let offset = 0; offset < 8; offset += 1) {
    const candidate = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset, h!, m!, 0);
    if (candidate.getTime() <= from.getTime()) continue;
    if (reminder.days.length === 0 || reminder.days.includes(candidate.getDay())) return candidate;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Prayer guides (Hanafi) — rakah sequences rebuilt from the website's base
// steps with the same rules as lib/worship/prayer-guides.ts `buildRakahs`.
// ---------------------------------------------------------------------------

import { prayerGuideData, type PrayerGuideDefinition, type PrayerStep } from "../data/prayerGuides";

export type { PrayerGuideDefinition, PrayerStep };
export const prayerGuides: PrayerGuideDefinition[] = prayerGuideData.prayerGuides;
export const hanafiSources = prayerGuideData.hanafiSources;

export type Rakah = { number: number; title: string; summary: string; ending: "continue" | "tashahhud" | "salam"; steps: PrayerStep[] };

function guideStep(name: string, override: Partial<PrayerStep> = {}): PrayerStep {
  const original = prayerGuideData.prayerSteps.find((value) => value.name === name);
  if (!original) throw new Error(`Unknown prayer step: ${name}`);
  return { ...original, key: name, audioName: name, ...override };
}

/** A complete explicit sequence for EACH unit (port of the website's buildRakahs). */
export function buildRakahs(guide: PrayerGuideDefinition, followingImam = false): Rakah[] {
  const follower = followingImam || guide.congregationOnly;
  const { qunut, shortSurah, finalDua } = prayerGuideData;
  return Array.from({ length: guide.count }, (_, i): Rakah => {
    const number = i + 1;
    const inPair = guide.pairs ? (i % 2) + 1 : number;
    const opening = inPair === 1;
    const final = guide.pairs ? inPair === 2 : number === guide.count;
    const middle = !final && inPair === 2;
    const extraSurah = guide.kind !== "Fard" || number <= 2;
    const renewedThana = !guide.pairs && guide.kind === "Sunnah Ghayr Mu’akkadah" && number === 3;
    const steps: PrayerStep[] = [];
    if (opening) steps.push(guideStep("Niyyah & takbir", { instruction: `Intend ${guide.prayer} ${guide.label} in your heart${guide.pairs ? " for this pair of two units" : ""}. Face the qibla and say the opening takbir, Allahu akbar. Raise the hands, then fold them for standing.`, note: "Raise the hands for the opening takbir, then fold them. Follow your teacher for posture details." }));
    if ((opening || renewedThana) && !follower) steps.push(guideStep("Thana / Sana", { instruction: `${renewedThana ? "At the start of the third unit of this four-unit non-emphasized Sunnah, recite Thana again." : "After the opening takbir, recite the opening praise quietly."} Then seek refuge before recitation.`, note: "Seek refuge: A‘udhu billahi minash-shaytanir-rajim. Say Bismillah before Al-Fatihah." }));
    steps.push(guideStep("Qiyam", follower ? {
      title: "Stand and follow the imam", arabic: "", transliteration: "", meaning: "", audioName: undefined,
      instruction: "Stand quietly and follow the imam. In Hanafi practice, a follower does not recite Al-Fatihah or an additional surah, in either audible or silent prayers. Do not precede the imam in movements.",
      note: "For joining late, opening praise and missed units, consult your teacher. This guide assumes joining from the start.",
    } : {
      instruction: `${opening || renewedThana ? "After the opening praise" : "Rise with Allahu akbar and stand upright"}, recite Bismillah and Al-Fatihah. Say Amin quietly. ${extraSurah ? "Then add a surah or verses you know, as shown in the next step." : "In this later Fard unit, recite Al-Fatihah without an additional surah, then bow."}`,
      note: guide.kind === "Fard" ? "This view describes individual recitation. Use “Following an imam” when praying in congregation." : "In Sunnah, Nafl and Witr, Al-Fatihah and an additional surah are recited in every unit.",
    }));
    if (!follower && extraSurah) steps.push({ ...shortSurah });
    if (guide.kind === "Wajib" && number === 3) steps.push({ ...qunut });
    steps.push(
      guideStep("Ruku‘"),
      guideStep("I‘tidal", { audioName: follower ? "Follower praise" : "I‘tidal", instruction: follower ? "Rise when the imam rises. Stand fully upright and say Rabbana wa lakal-hamd. Pause before following him into prostration." : "Rise fully, saying Sami‘allahu liman hamidah. When praying alone, also say Rabbana wa lakal-hamd. Pause upright.", note: "Hands rest at the sides while upright after ruku‘." }),
      guideStep("First sujud"),
      guideStep("Jalsah"),
      guideStep("Second sujud", { instruction: "Say Allahu akbar and perform the second prostration, becoming still and reciting the glorification. After this, follow the next instruction for this particular unit.", note: "Each unit contains two prostrations, separated by a calm sitting." }),
    );
    if (middle || final) steps.push(guideStep("Tashahhud", { instruction: `After the second prostration, sit and recite the tashahhud. ${final ? "This is the final sitting of this prayer or pair. Continue with blessings and dua." : guide.kind === "Sunnah Ghayr Mu’akkadah" ? "In this non-emphasized four-unit Sunnah, also recite blessings and dua before rising for the third unit." : "This is the middle sitting: recite tashahhud only, then rise for the next unit. Do not end with salam."}`, note: "At the first ash-hadu, prepare the right hand: fold the little and ring fingers and join the thumb and middle finger. Raise the right index finger at la ilaha and lower it at illallah. Follow your teacher for details; recognized practices vary." }));
    if (final || (middle && guide.kind === "Sunnah Ghayr Mu’akkadah")) steps.push(guideStep("Salawat", { instruction: "While seated, recite blessings upon the Prophet after tashahhud." }), { ...finalDua });
    if (final) steps.push(guideStep("Taslim", { instruction: `Turn the head to the right and then the left, saying As-salamu ‘alaykum wa rahmatullah each time. ${guide.pairs && number < guide.count ? "This ends this pair. Begin the next pair with a fresh intention and opening takbir." : "This completes this prayer block."} ${follower ? "Follow the imam; do not end before him." : ""}` }));
    return {
      number,
      title: `Rak‘ah ${number}`,
      ending: final ? "salam" : middle ? "tashahhud" : "continue",
      steps,
      summary: final ? (guide.pairs && number < guide.count ? "Complete this pair with salam, then begin the next pair." : "Final sitting, blessings, dua and salam.") : middle ? "Middle sitting and tashahhud; continue without salam." : "Complete both prostrations, then rise for the next unit.",
    };
  });
}
