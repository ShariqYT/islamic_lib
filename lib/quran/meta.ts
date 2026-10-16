import { defaultQuranReciter, quranReciter, type QuranReciterId } from "./reciters";

/**
 * Qur'an reference data that is safe to use on the server and in the browser: verse counts,
 * translation languages, recitation URLs and the curated daily selections.
 */

/** Verses per surah (Hafs numbering), surah 1 first. Checked against the bundled text in tests. */
export const surahVerseCounts = [
  7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
  112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85,
  54, 53, 89, 59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13,
  14, 11, 11, 18, 12, 12, 30, 52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42,
  29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15, 21, 11, 8, 8, 19, 5, 8, 8, 11,
  11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6,
] as const;

export const surahCount = 114;
export const totalVerseCount = 6236;

export const quranTranslationLanguages = [
  { code: "en", label: "English", native: "English", translator: "Saheeh International" },
  { code: "ur", label: "Urdu", native: "اردو", translator: "Abul A'la Maududi" },
  { code: "bn", label: "Bengali", native: "বাংলা", translator: "Muhiuddin Khan" },
  { code: "id", label: "Indonesian", native: "Bahasa Indonesia", translator: "Indonesian Ministry of Religious Affairs" },
  { code: "tr", label: "Turkish", native: "Türkçe", translator: "Diyanet İşleri" },
  { code: "fr", label: "French", native: "Français", translator: "Muhammad Hamidullah" },
  { code: "es", label: "Spanish", native: "Español", translator: "Muhammad Isa García" },
  { code: "ru", label: "Russian", native: "Русский", translator: "Elmir Kuliev" },
  { code: "sv", label: "Swedish", native: "Svenska", translator: "Knut Bernström" },
  { code: "zh", label: "Chinese", native: "中文", translator: "Muhammad Makin" },
] as const;

export type QuranTranslationCode = (typeof quranTranslationLanguages)[number]["code"];
export const defaultTranslation: QuranTranslationCode = "en";

export function isTranslationCode(value: unknown): value is QuranTranslationCode {
  return typeof value === "string" && quranTranslationLanguages.some((language) => language.code === value);
}

export function translationLanguage(code: QuranTranslationCode) {
  return quranTranslationLanguages.find((language) => language.code === code) ?? quranTranslationLanguages[0];
}

/** Text direction for a translation; Urdu is the only right-to-left translation bundled. */
export function translationDirection(code: QuranTranslationCode): "rtl" | "ltr" {
  return code === "ur" ? "rtl" : "ltr";
}

export function isValidSurah(value: number) {
  return Number.isInteger(value) && value >= 1 && value <= surahCount;
}

export function isValidVerse(surah: number, verse: number) {
  return isValidSurah(surah) && Number.isInteger(verse) && verse >= 1 && verse <= surahVerseCounts[surah - 1];
}

/** 1-based position of a verse in the whole Qur'an (2:255 → 262), used by recitation CDNs. */
export function globalVerseNumber(surah: number, verse: number) {
  if (!isValidVerse(surah, verse)) throw new RangeError(`Unknown verse ${surah}:${verse}`);
  let offset = 0;
  for (let index = 0; index < surah - 1; index += 1) offset += surahVerseCounts[index];
  return offset + verse;
}

/** Published human recitations, one file per verse; Alafasy remains the default. */
export function recitationUrl(surah: number, verse: number, reciterId: QuranReciterId = defaultQuranReciter) {
  const reciter = quranReciter(reciterId);
  return `https://cdn.islamic.network/quran/audio/${reciter.bitrate}/${reciter.id}/${globalVerseNumber(surah, verse)}.mp3`;
}

/** Al-Fatihah counts the basmalah as its first verse and At-Tawbah opens without one. */
export function showsBasmalahHeader(surah: number) {
  return surah !== 1 && surah !== 9;
}

export type VerseRange = { surah: number; from: number; to: number };

export function parseVerseRange(reference: string): VerseRange {
  const match = /^(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?$/.exec(reference.trim());
  if (!match) throw new RangeError(`Invalid verse reference: ${reference}`);
  const surah = Number(match[1]);
  const from = Number(match[2]);
  const to = match[3] ? Number(match[3]) : from;
  if (!isValidVerse(surah, from) || !isValidVerse(surah, to) || to < from) throw new RangeError(`Invalid verse reference: ${reference}`);
  return { surah, from, to };
}

export function formatVerseRange({ surah, from, to }: VerseRange) {
  return from === to ? `${surah}:${from}` : `${surah}:${from}–${to}`;
}

/** Verses that read well on their own, one shown per day. */
export const verseOfTheDayReferences = [
  "2:152", "2:153", "2:186", "2:255", "2:286", "3:139", "3:200", "9:51", "13:28", "14:7",
  "16:97", "16:128", "18:46", "24:35", "25:63", "29:69", "33:41", "39:53", "40:60", "49:10",
  "49:13", "50:16", "55:13", "65:3", "93:3", "93:5", "94:5", "94:6", "112:1", "2:45",
  "6:162", "7:56", "10:62", "20:46", "41:34", "64:11", "67:2", "17:82", "30:21", "31:18",
  "42:43", "47:7", "51:56", "87:14", "3:134", "2:269", "11:115", "22:77", "99:7", "66:8",
] as const;

/** Supplications from the Qur'an with a short theme, one shown per day. */
export const quranicDuas = [
  { reference: "1:6-7", theme: "For guidance" },
  { reference: "2:201", theme: "For good in both worlds" },
  { reference: "2:250", theme: "For patience and steadfastness" },
  { reference: "2:286", theme: "For ease and forgiveness" },
  { reference: "3:8", theme: "For a steadfast heart" },
  { reference: "3:16", theme: "For forgiveness" },
  { reference: "3:53", theme: "For firm belief" },
  { reference: "3:147", theme: "For forgiveness and firm footing" },
  { reference: "3:193", theme: "For a good ending" },
  { reference: "3:194", theme: "For the promised reward" },
  { reference: "7:23", theme: "For mercy after a mistake" },
  { reference: "7:126", theme: "For patience" },
  { reference: "7:151", theme: "For yourself and your family" },
  { reference: "10:85-86", theme: "For trust and protection" },
  { reference: "14:40-41", theme: "For prayer, parents and believers" },
  { reference: "17:24", theme: "For your parents" },
  { reference: "17:80", theme: "For good beginnings and endings" },
  { reference: "18:10", theme: "For mercy and right guidance" },
  { reference: "20:25-28", theme: "For confidence and clear speech" },
  { reference: "21:83", theme: "In hardship" },
  { reference: "23:97-98", theme: "For protection" },
  { reference: "23:109", theme: "For mercy" },
  { reference: "23:118", theme: "For forgiveness and mercy" },
  { reference: "25:74", theme: "For your family" },
  { reference: "26:83-85", theme: "For wisdom and righteous company" },
  { reference: "27:19", theme: "For gratitude" },
  { reference: "28:24", theme: "In need" },
  { reference: "59:10", theme: "For a heart free of resentment" },
  { reference: "71:28", theme: "For parents and all believers" },
  { reference: "12:101", theme: "For a good end" },
] as const;

/** Day number for a `YYYY-MM-DD` key, so every visitor sees the same pick on the same local date. */
export function dayIndex(dateKey: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) throw new RangeError(`Invalid date key: ${dateKey}`);
  return Math.floor(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000);
}

export function verseOfTheDayReference(dateKey: string) {
  const index = dayIndex(dateKey);
  return verseOfTheDayReferences[((index % verseOfTheDayReferences.length) + verseOfTheDayReferences.length) % verseOfTheDayReferences.length];
}

export function duaOfTheDay(dateKey: string) {
  // Offset so the verse and the supplication don't cycle in lockstep.
  const index = dayIndex(dateKey) + 7;
  return quranicDuas[((index % quranicDuas.length) + quranicDuas.length) % quranicDuas.length];
}

/** `YYYY-MM-DD` for a date in the given time zone (the browser's own zone when omitted). */
export function localDateKey(date: Date, timeZone?: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** The date keys around `date` in UTC, so the server can send every pick a visitor's local date might need. */
export function surroundingDateKeys(date: Date) {
  return [-1, 0, 1].map((offset) => localDateKey(new Date(date.getTime() + offset * 86_400_000), "UTC"));
}
