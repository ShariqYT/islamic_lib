export const QURAN_BATCH_SIZE = 20;
export type VerseRange = { start: number; end: number };
/** A small window around a deep-linked verse; indexes are zero-based, end exclusive. */
export function initialVerseRange(total: number, initialVerse: number | null): VerseRange {
  const count = Math.max(0, Math.floor(total));
  const target = Number.isInteger(initialVerse) ? initialVerse! : 1;
  const start = Math.max(0, Math.min(count - 1, target - 4));
  return { start, end: Math.min(count, start + QURAN_BATCH_SIZE) };
}
export function extendVerseRange(range: VerseRange, total: number, direction: "earlier" | "later"): VerseRange {
  return direction === "earlier" ? { ...range, start: Math.max(0, range.start - QURAN_BATCH_SIZE) } : { ...range, end: Math.min(total, range.end + QURAN_BATCH_SIZE) };
}

/** Bring an audio jump into view without rendering all intervening verses. */
export function rangeForAudioVerse(range: VerseRange, total: number, verse: number): VerseRange {
  if (verse - 1 >= range.start && verse <= range.end) return range;
  if (verse === range.end + 1) return extendVerseRange(range, total, "later");
  return initialVerseRange(total, verse);
}
