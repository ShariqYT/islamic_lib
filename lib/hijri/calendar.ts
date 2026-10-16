/**
 * Hijri dates from the browser's (or Node's) built-in Umm al-Qura calendar — no data files or network.
 * Local moon sighting can move a date by a day; the UI says so wherever dates are shown.
 */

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

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone?: string) {
  const key = timeZone ?? "";
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric", ...(timeZone ? { timeZone } : {}) });
    formatters.set(key, formatter);
  }
  return formatter;
}

/** The Umm al-Qura date of `date` (in `timeZone`, or the runtime's zone). */
export function toHijri(date: Date, timeZone?: string): HijriDate {
  const parts = formatterFor(timeZone).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? NaN);
  return { day: read("day"), month: read("month"), year: read("year") };
}

export function formatHijri(date: HijriDate, style: "long" | "arabic" = "long") {
  const month = hijriMonths[date.month - 1];
  if (!month) return "";
  if (style === "arabic") return `${date.day.toLocaleString("ar-SA")} ${month.arabic} ${date.year.toLocaleString("ar-SA", { useGrouping: false })} هـ`;
  return `${date.day} ${month.name} ${date.year} AH`;
}

/** Midday on the calendar day `offset` days after `from` — midday keeps DST changes from skipping a day. */
function dayAfter(from: Date, offset: number) {
  return new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset, 12);
}

/** The next Gregorian day (today included) whose Hijri date is `month`/`day`, within about 13 months. */
export function nextHijriOccurrence(month: number, day: number, from: Date, timeZone?: string): Date | null {
  for (let offset = 0; offset <= 400; offset += 1) {
    const candidate = dayAfter(from, offset);
    const hijri = toHijri(candidate, timeZone);
    if (hijri.month === month && hijri.day === day) return candidate;
  }
  return null;
}

export type IslamicEvent = { id: string; title: string; detail: string; month: number; day: number };

/** Widely observed dates only; each is shown with its estimated Gregorian date. */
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

export function upcomingIslamicEvents(from: Date, timeZone?: string) {
  return islamicEvents
    .map((event) => ({ ...event, date: nextHijriOccurrence(event.month, event.day, from, timeZone) }))
    .filter((event): event is IslamicEvent & { date: Date } => event.date !== null)
    .sort((left, right) => left.date.getTime() - right.date.getTime());
}

export type Season =
  | { kind: "ramadan"; day: number; daysLeft: number }
  | { kind: "eid-al-fitr"; day: number }
  | { kind: "dhul-hijjah"; day: number }
  | { kind: "eid-al-adha"; day: number }
  | { kind: "none" };

/** What the calendar is celebrating today, for the Ramadan banner and page. */
export function currentSeason(date: HijriDate): Season {
  if (date.month === 9) return { kind: "ramadan", day: date.day, daysLeft: Math.max(0, 30 - date.day) };
  if (date.month === 10 && date.day <= 3) return { kind: "eid-al-fitr", day: date.day };
  if (date.month === 12 && date.day >= 10 && date.day <= 13) return { kind: "eid-al-adha", day: date.day - 9 };
  if (date.month === 12 && date.day <= 9) return { kind: "dhul-hijjah", day: date.day };
  return { kind: "none" };
}

/** Whole days from the start of `from`'s day to the start of `to`'s day. */
export function daysBetween(from: Date, to: Date) {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();
  return Math.round((end - start) / 86_400_000);
}
