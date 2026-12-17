import {
  pageCount,
  pageStarts,
  quranicDuaReferences,
  surahVerseCounts,
  verseFromGlobal,
  verseOfTheDayReferences,
} from "../data/quranMeta";
import type { KhatamPlan } from "../types";

/**
 * Qur'an data for the desktop reader. Text comes from the same `quran-json`
 * package the website bundles (Uthmani script, transliteration and ten
 * translations), fetched from the jsDelivr CDN and cached on the device.
 * Verse-by-verse recitation audio comes from cdn.islamic.network, exactly
 * like the website reader.
 */

const QURAN_CDN = "https://cdn.jsdelivr.net/npm/quran-json@3.1.2/dist/chapters";

export const quranTranslationLanguages = [
  { code: "en", label: "English", native: "English" },
  { code: "ur", label: "Urdu", native: "اردو" },
  { code: "bn", label: "Bengali", native: "বাংলা" },
  { code: "id", label: "Indonesian", native: "Bahasa Indonesia" },
  { code: "tr", label: "Turkish", native: "Türkçe" },
  { code: "fr", label: "French", native: "Français" },
  { code: "es", label: "Spanish", native: "Español" },
  { code: "ru", label: "Russian", native: "Русский" },
  { code: "sv", label: "Swedish", native: "Svenska" },
  { code: "zh", label: "Chinese", native: "中文" },
] as const;
export type QuranTranslationCode = (typeof quranTranslationLanguages)[number]["code"];
export const defaultTranslation: QuranTranslationCode = "en";
export function isTranslationCode(value: unknown): value is QuranTranslationCode {
  return typeof value === "string" && quranTranslationLanguages.some((l) => l.code === value);
}
export function translationDirection(code: QuranTranslationCode): "rtl" | "ltr" {
  return code === "ur" ? "rtl" : "ltr";
}

export const quranReciters = [
  { id: "ar.alafasy", name: "Mishary Rashid Alafasy", bitrate: 128 },
  { id: "ar.husary", name: "Mahmoud Khalil Al-Husary", bitrate: 128 },
  { id: "ar.abdurrahmaansudais", name: "Abdurrahman As-Sudais", bitrate: 192 },
  { id: "ar.abdullahbasfar", name: "Abdullah Basfar", bitrate: 192 },
  { id: "ar.hudhaify", name: "Ali Al-Hudhaify", bitrate: 128 },
] as const;
export type QuranReciterId = (typeof quranReciters)[number]["id"];
export const defaultQuranReciter: QuranReciterId = "ar.alafasy";
export function quranReciter(value: unknown) {
  return quranReciters.find((r) => r.id === value) ?? quranReciters[0]!;
}

export function globalVerseNumber(surah: number, verse: number): number {
  let offset = 0;
  for (let i = 0; i < surah - 1; i += 1) offset += surahVerseCounts[i]!;
  return offset + verse;
}

export function recitationUrl(surah: number, verse: number, reciterId: QuranReciterId = defaultQuranReciter): string {
  const reciter = quranReciter(reciterId);
  return `https://cdn.islamic.network/quran/audio/${reciter.bitrate}/${reciter.id}/${globalVerseNumber(surah, verse)}.mp3`;
}

export function showsBasmalahHeader(surah: number): boolean {
  return surah !== 1 && surah !== 9;
}
export const BASMALAH = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";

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
  verses?: { id: number; text: string; transliteration?: string; translation?: string }[];
};

const memoryCache = new Map<string, unknown>();

function cacheGet<T>(key: string): T | null {
  const hit = memoryCache.get(key);
  if (hit) return hit as T;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as T;
      memoryCache.set(key, parsed);
      return parsed;
    }
  } catch {
    /* storage unavailable */
  }
  return null;
}
function cacheSet(key: string, value: unknown) {
  memoryCache.set(key, value);
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota: keep the in-memory copy only */
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Qur'an text could not be loaded (${response.status}). Check your connection and retry.`);
  return (await response.json()) as T;
}

export async function getSurahIndex(language: QuranTranslationCode = defaultTranslation): Promise<SurahSummary[]> {
  const code = isTranslationCode(language) ? language : defaultTranslation;
  const key = `nl-quran-index-${code}`;
  const cached = cacheGet<SurahSummary[]>(key);
  if (cached) return cached;
  const raw = await fetchJson<RawChapter[]>(`${QURAN_CDN}/${code}/index.json`);
  const index = raw.map((c) => ({
    id: c.id,
    name: c.name,
    transliteration: c.transliteration,
    translation: c.translation,
    type: c.type,
    totalVerses: c.total_verses,
  }));
  cacheSet(key, index);
  return index;
}

export async function getSurah(id: number, language: QuranTranslationCode = defaultTranslation): Promise<Surah> {
  const code = isTranslationCode(language) ? language : defaultTranslation;
  const key = `nl-quran-surah-${code}-${id}`;
  const cached = cacheGet<Surah>(key);
  if (cached) return cached;
  const raw = await fetchJson<RawChapter>(`${QURAN_CDN}/${code}/${id}.json`);
  const surah: Surah = {
    id: raw.id,
    name: raw.name,
    transliteration: raw.transliteration,
    translation: raw.translation,
    type: raw.type,
    totalVerses: raw.total_verses,
    verses: (raw.verses ?? []).map((v) => ({
      id: v.id,
      text: v.text,
      transliteration: v.transliteration ?? "",
      translation: v.translation ?? "",
    })),
  };
  cacheSet(key, surah);
  return surah;
}

/** One verse (Arabic + transliteration + translation) for daily picks and cards. */
export async function getVerse(surah: number, verse: number, language: QuranTranslationCode = defaultTranslation): Promise<QuranVerse & { surah: SurahSummary }> {
  const full = await getSurah(surah, language);
  const found = full.verses.find((v) => v.id === verse) ?? full.verses[verse - 1];
  if (!found) throw new Error("That verse could not be found.");
  return { ...found, surah: full };
}

// ---------------------------------------------------------------------------
// Daily picks (same selection rules as the website)
// ---------------------------------------------------------------------------

export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
export function dayIndex(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return 0;
  return Math.floor(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000);
}
export function verseOfTheDayReference(dateKey: string): string {
  const index = dayIndex(dateKey);
  const len = verseOfTheDayReferences.length;
  return verseOfTheDayReferences[((index % len) + len) % len]!;
}
export function duaOfTheDay(dateKey: string): { reference: string; theme: string } {
  const index = dayIndex(dateKey) + 7;
  const len = quranicDuaReferences.length;
  return quranicDuaReferences[((index % len) + len) % len]!;
}
export function parseVerseRange(reference: string): { surah: number; from: number; to: number } {
  const parts = reference.split(":").map((p) => p.trim());
  const surah = Number(parts[0]);
  const range = (parts[1] ?? "").split("-").map((p) => Number(p.trim()));
  return { surah, from: range[0] ?? 1, to: range[1] ?? range[0] ?? 1 };
}

// ---------------------------------------------------------------------------
// Tafsir (open Tafsir API via jsDelivr, same editions as the website)
// ---------------------------------------------------------------------------

export type TafsirEdition = { slug: string; name: string; author: string; language: string; direction: "ltr" | "rtl"; concise?: boolean };
export const tafsirEditions: TafsirEdition[] = [
  { slug: "en-tafsir-al-mukhtasar", name: "Al-Mukhtasar", author: "Tafsir Center for Quranic Studies", language: "English", direction: "ltr", concise: true },
  { slug: "en-tafisr-ibn-kathir", name: "Ibn Kathir (abridged)", author: "Hafiz Ibn Kathir", language: "English", direction: "ltr" },
  { slug: "en-tafsir-maarif-ul-quran", name: "Ma'arif al-Qur'an", author: "Mufti Muhammad Shafi", language: "English", direction: "ltr" },
  { slug: "en-tazkirul-quran", name: "Tazkirul Quran", author: "Maulana Wahiduddin Khan", language: "English", direction: "ltr" },
  { slug: "en-al-jalalayn", name: "Al-Jalalayn", author: "Al-Mahalli & As-Suyuti", language: "English", direction: "ltr", concise: true },
  { slug: "ur-tafseer-ibn-e-kaseer", name: "تفسیر ابن کثیر", author: "Hafiz Ibn Kathir", language: "Urdu", direction: "rtl" },
  { slug: "ur-tafsir-bayan-ul-quran", name: "بیان القرآن", author: "Dr. Israr Ahmad", language: "Urdu", direction: "rtl" },
  { slug: "ur-tazkirul-quran", name: "تذکیر القرآن", author: "Maulana Wahiduddin Khan", language: "Urdu", direction: "rtl" },
  { slug: "ur-tafsir-as-saadi-urdu", name: "تفسیر السعدی", author: "Abd al-Rahman as-Sa'di", language: "Urdu", direction: "rtl" },
  { slug: "ar-tafsir-muyassar", name: "التفسير الميسر", author: "King Fahd Complex", language: "Arabic", direction: "rtl", concise: true },
  { slug: "ar-tafsir-ibn-kathir", name: "تفسير ابن كثير", author: "Hafiz Ibn Kathir", language: "Arabic", direction: "rtl" },
  { slug: "ar-tafsir-as-saadi", name: "تفسير السعدي", author: "Abd al-Rahman as-Sa'di", language: "Arabic", direction: "rtl" },
  { slug: "ar-tafsir-al-jalalayn", name: "تفسير الجلالين", author: "Al-Mahalli & As-Suyuti", language: "Arabic", direction: "rtl", concise: true },
  { slug: "bn-tafsir-ahsanul-bayaan", name: "তাফসীর আহসানুল বায়ান", author: "Bayaan Foundation", language: "Bengali", direction: "ltr" },
  { slug: "bn-tafsir-abu-bakr-zakaria", name: "তাফসীর আবু বকর যাকারিয়া", author: "King Fahd Complex", language: "Bengali", direction: "ltr" },
  { slug: "id-tafsir-as-saadi", name: "Tafsir As-Sa'di", author: "Abd al-Rahman as-Sa'di", language: "Indonesian", direction: "ltr" },
  { slug: "tr-tafsir-ibne-kathir", name: "İbn Kesir Tefsiri", author: "Hafiz Ibn Kathir", language: "Turkish", direction: "ltr" },
  { slug: "fr-tafsir-as-saadi", name: "Tafsir As-Sa'di", author: "Abd al-Rahman as-Sa'di", language: "French", direction: "ltr" },
  { slug: "ru-tafseer-al-saddi", name: "Тафсир ас-Саади", author: "Abd al-Rahman as-Sa'di", language: "Russian", direction: "ltr" },
  { slug: "spanish-mokhtasar", name: "Al-Mukhtasar", author: "Tafsir Center for Quranic Studies", language: "Spanish", direction: "ltr", concise: true },
  { slug: "chinese-mokhtasar", name: "古兰经简明注释", author: "Tafsir Center for Quranic Studies", language: "Chinese", direction: "ltr", concise: true },
];
const tafsirByTranslation: Record<QuranTranslationCode, string> = {
  en: "en-tafsir-al-mukhtasar",
  ur: "ur-tafseer-ibn-e-kaseer",
  bn: "bn-tafsir-ahsanul-bayaan",
  id: "id-tafsir-as-saadi",
  tr: "tr-tafsir-ibne-kathir",
  fr: "fr-tafsir-as-saadi",
  es: "spanish-mokhtasar",
  ru: "ru-tafseer-al-saddi",
  sv: "en-tafsir-al-mukhtasar",
  zh: "chinese-mokhtasar",
};
export function tafsirFor(preferred: string | undefined, translation: QuranTranslationCode): TafsirEdition {
  const slug = preferred && tafsirEditions.some((e) => e.slug === preferred) ? preferred : tafsirByTranslation[translation];
  return tafsirEditions.find((e) => e.slug === slug) ?? tafsirEditions[0]!;
}
const TAFSIR_BASES = [
  "https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@v1.2.2/tafsir",
  "https://fastly.jsdelivr.net/gh/spa5k/tafsir_api@v1.2.2/tafsir",
  "https://gcore.jsdelivr.net/gh/spa5k/tafsir_api@v1.2.2/tafsir",
];
export async function getTafsir(slug: string, surah: number, verse: number): Promise<string> {
  const key = `nl-tafsir-${slug}-${surah}-${verse}`;
  const cached = cacheGet<string>(key);
  if (cached) return cached;
  let lastError: unknown = null;
  for (const base of TAFSIR_BASES) {
    try {
      const raw = await fetchJson<unknown>(`${base}/${encodeURIComponent(slug)}/${surah}/${verse}.json`);
      const text =
        typeof raw === "string"
          ? raw
          : ((raw as { text?: string; tafsir?: string })?.text ?? (raw as { tafsir?: string })?.tafsir ?? "");
      if (text) {
        cacheSet(key, text);
        return text;
      }
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Tafsir could not be loaded.");
}
export function tafsirParagraphs(text: string): string[] {
  return text.split(/\n{2,}/).map((p) => p.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
}

// ---------------------------------------------------------------------------
// Khatam (completion) planner — same portions/status rules as the website
// ---------------------------------------------------------------------------

export const khatamDayOptions = [7, 10, 15, 20, 30, 60] as const;

export type KhatamPortion = {
  day: number;
  fromPage: number;
  toPage: number;
  start: { surah: number; verse: number };
  end: { surah: number; verse: number };
  startId: number;
  endId: number;
};

export function khatamPortions(days: number): KhatamPortion[] {
  const total = Math.max(1, Math.min(pageCount, Math.floor(days)));
  return Array.from({ length: total }, (_, index) => {
    const fromPage = Math.floor((index * pageCount) / total) + 1;
    const toPage = Math.floor(((index + 1) * pageCount) / total);
    const startId = pageStarts[fromPage]!;
    const endId = pageStarts[toPage + 1]! - 1;
    return { day: index + 1, fromPage, toPage, start: verseFromGlobal(startId), end: verseFromGlobal(endId), startId, endId };
  });
}

export function daysBetweenKeys(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round((Date.UTC(ty!, tm! - 1, td!) - Date.UTC(fy!, fm! - 1, fd!)) / 86_400_000);
}
export function addDaysToKey(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year!, month! - 1, day! + days)).toISOString().slice(0, 10);
}
export function khatamStatus(plan: KhatamPlan, todayKey: string) {
  const portions = khatamPortions(plan.days);
  const done = new Set(plan.done);
  const scheduledDay = Math.max(1, Math.min(plan.days, daysBetweenKeys(plan.startDate, todayKey) + 1));
  const nextPortion = portions.find((p) => !done.has(p.day)) ?? null;
  const completed = done.size;
  return {
    portions,
    scheduledDay,
    nextPortion,
    completed,
    finished: completed >= plan.days,
    behind: Math.max(0, scheduledDay - 1 - completed),
    ahead: Math.max(0, completed - scheduledDay),
    pagesPerDay: Math.round((pageCount / plan.days) * 10) / 10,
    finishDate: addDaysToKey(plan.startDate, plan.days - 1),
    percent: Math.round((completed / plan.days) * 100),
  };
}
export function toggleKhatamDay(plan: KhatamPlan, day: number): KhatamPlan {
  const done = new Set(plan.done);
  if (done.has(day)) done.delete(day);
  else if (day >= 1 && day <= plan.days) done.add(day);
  return { ...plan, done: [...done].sort((a, b) => a - b) };
}

/** Credit whole daily portions traversed in a continuous forward reading session.
 * Advancing from a surah is treated as the reader confirming its remaining verses.
 * A partial portion is never completed and already-completed days are untouched. */
export function completeKhatamRange(plan: KhatamPlan, startId: number, endId: number): KhatamPlan {
  if (!Number.isInteger(startId) || !Number.isInteger(endId) || startId < 1 || endId > 6236 || endId < startId) return plan;
  const done = new Set(plan.done);
  let changed = false;
  for (const portion of khatamPortions(plan.days)) {
    if (portion.startId >= startId && portion.endId <= endId && !done.has(portion.day)) {
      done.add(portion.day);
      changed = true;
    }
  }
  return changed ? { ...plan, done: [...done].sort((a, b) => a - b) } : plan;
}
