import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cacheLife } from "next/cache";
import {
  defaultTranslation,
  duaOfTheDay,
  formatVerseRange,
  isTranslationCode,
  isValidSurah,
  parseVerseRange,
  surroundingDateKeys,
  verseOfTheDayReference,
  type QuranTranslationCode,
} from "@/lib/quran/meta";

/**
 * Qur'an text from the quran-json package (Uthmani script from QuranEnc, transliteration from Tanzil,
 * translations from Tanzil and QuranEnc). Files are read from node_modules and cached for the life
 * of the deployment; next.config.ts traces them into the server bundle.
 */
const dataDirectory = path.join(/* turbopackIgnore: true */ process.cwd(), "node_modules", "quran-json", "dist");

export type SurahSummary = {
  id: number;
  name: string;
  transliteration: string;
  translation: string;
  type: "meccan" | "medinan";
  totalVerses: number;
};

export type QuranVerse = { id: number; text: string; transliteration: string; translation: string };
export type Surah = SurahSummary & { verses: QuranVerse[] };

type RawChapter = {
  id: number;
  name: string;
  transliteration: string;
  translation: string;
  type: "meccan" | "medinan";
  total_verses: number;
  verses?: Array<{ id: number; text: string; transliteration?: string; translation?: string }>;
};

async function readJson<T>(...segments: string[]): Promise<T> {
  // The needed files are traced explicitly in next.config.ts; skip the bundler's broad pattern analysis.
  return JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ dataDirectory, ...segments), "utf8")) as T;
}

function toSummary(chapter: RawChapter): SurahSummary {
  return {
    id: chapter.id,
    name: chapter.name,
    transliteration: chapter.transliteration,
    translation: chapter.translation,
    type: chapter.type,
    totalVerses: chapter.total_verses,
  };
}

/** All 114 surahs with names translated into `language`. */
export async function getSurahIndex(language: QuranTranslationCode = defaultTranslation): Promise<SurahSummary[]> {
  "use cache";
  cacheLife("max");
  const code = isTranslationCode(language) ? language : defaultTranslation;
  const chapters = await readJson<RawChapter[]>("chapters", code, "index.json");
  return chapters.map(toSummary);
}

/** One surah with Arabic text, transliteration and the chosen translation. */
export async function getSurah(id: number, language: QuranTranslationCode = defaultTranslation): Promise<Surah | null> {
  "use cache";
  cacheLife("max");
  if (!isValidSurah(id)) return null;
  const code = isTranslationCode(language) ? language : defaultTranslation;
  const chapter = await readJson<RawChapter>("chapters", code, `${id}.json`);
  return {
    ...toSummary(chapter),
    verses: (chapter.verses ?? []).map((verse) => ({
      id: verse.id,
      text: verse.text,
      transliteration: verse.transliteration ?? "",
      translation: verse.translation ?? "",
    })),
  };
}

/** Just the translated lines of a surah, for switching translations in the reader. */
export async function getSurahTranslation(id: number, language: QuranTranslationCode) {
  "use cache";
  cacheLife("max");
  const surah = await getSurah(id, language);
  if (!surah) return null;
  return { id: surah.id, language, name: surah.translation, verses: surah.verses.map((verse) => ({ id: verse.id, translation: verse.translation })) };
}

export type VersePassage = {
  reference: string;
  label: string;
  surah: Pick<SurahSummary, "id" | "name" | "transliteration" | "translation">;
  from: number;
  to: number;
  verses: QuranVerse[];
};

/** A verse or short range such as "2:255" or "20:25-28". */
export async function getPassage(reference: string, language: QuranTranslationCode = defaultTranslation): Promise<VersePassage | null> {
  "use cache";
  cacheLife("max");
  let range;
  try { range = parseVerseRange(reference); } catch { return null; }
  const surah = await getSurah(range.surah, language);
  if (!surah) return null;
  return {
    reference,
    label: formatVerseRange(range),
    surah: { id: surah.id, name: surah.name, transliteration: surah.transliteration, translation: surah.translation },
    from: range.from,
    to: range.to,
    verses: surah.verses.slice(range.from - 1, range.to),
  };
}

export type DailySelection = { dateKey: string; verse: VersePassage; dua: VersePassage & { theme: string } };

/**
 * The verse and supplication for the UTC days around `now`. The browser picks the entry for its
 * own local date, so visitors east or west of UTC still see "today".
 */
export async function getDailySelections(now: Date): Promise<DailySelection[]> {
  const selections = await Promise.all(surroundingDateKeys(now).map(async (dateKey): Promise<DailySelection | null> => {
    const duaPick = duaOfTheDay(dateKey);
    const [verse, dua] = await Promise.all([getPassage(verseOfTheDayReference(dateKey)), getPassage(duaPick.reference)]);
    return verse && dua ? { dateKey, verse, dua: { ...dua, theme: duaPick.theme as string } } : null;
  }));
  return selections.filter((selection): selection is DailySelection => selection !== null);
}
