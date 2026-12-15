import { pageCount, pageOfVerse, surahVerseCounts } from "../data/quranMeta";
import { globalVerseNumber, khatamPortions } from "../services/quran";
import type { KhatamPlan } from "../types";

/** A reading position, not proof that any verse or page has been completed. */
export function quranReadingPosition(surah: number, verse: number, plan: KhatamPlan | null) {
  const totalVerses = surahVerseCounts[surah - 1];
  if (!Number.isInteger(surah) || !totalVerses || !Number.isInteger(verse) || verse < 1 || verse > totalVerses) return null;
  const globalId = globalVerseNumber(surah, verse);
  const page = pageOfVerse(globalId);
  const portion = plan ? khatamPortions(plan.days).find((item) => globalId >= item.startId && globalId <= item.endId) ?? null : null;
  return {
    surah, verse, totalVerses, page, totalPages: pageCount,
    versePercent: Math.round((verse / totalVerses) * 100),
    portion: portion && plan ? {
      day: portion.day, days: plan.days, fromPage: portion.fromPage, toPage: portion.toPage,
      pageIndex: page - portion.fromPage + 1, pageTotal: portion.toPage - portion.fromPage + 1,
      done: plan.done.includes(portion.day),
    } : null,
  };
}

/** Choose the verse at the reading line; positions above the first use the first verse. */
export function readingLineIndex(count: number, readingLine: number, getTop: (index: number) => number): number {
  if (count <= 0) return -1;
  let low = 0, high = count - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (getTop(mid) <= readingLine) low = mid;
    else high = mid - 1;
  }
  return low;
}
