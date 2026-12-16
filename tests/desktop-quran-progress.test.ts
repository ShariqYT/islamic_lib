import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { quranReadingPosition, readingLineIndex } from '../apps/desktop/src/lib/quranReadingProgress';
import { khatamPortions } from '../apps/desktop/src/services/quran';
import type { KhatamPlan } from '../apps/desktop/src/types';

const plan: KhatamPlan = { days: 30, startDate: '2026-01-01', done: [1], createdAt: 5 };
describe('Quran reading position', () => {
  it('calculates verse and Mushaf page accurately without a plan', () => {
    expect(quranReadingPosition(1, 1, null)).toMatchObject({ surah: 1, verse: 1, totalVerses: 7, page: 1, totalPages: 604, portion: null });
    expect(quranReadingPosition(2, 1, null)?.page).toBe(2);
    expect(quranReadingPosition(1, 8, null)).toBeNull();
    expect(quranReadingPosition(115, 1, null)).toBeNull();
  });
  it('shows the portion matching the current verse, including completed days', () => {
    const first = khatamPortions(30)[0]!;
    const second = khatamPortions(30)[1]!;
    expect(quranReadingPosition(first.start.surah, first.start.verse, plan)?.portion).toMatchObject({ day: 1, pageIndex: 1, pageTotal: 20, done: true });
    expect(quranReadingPosition(second.start.surah, second.start.verse, plan)?.portion).toMatchObject({ day: 2, pageIndex: 1, done: false });
    expect(quranReadingPosition(first.end.surah, first.end.verse, plan)?.portion?.pageIndex).toBe(20);
  });
  it('finds the current verse in both scroll directions, without measuring every verse', () => {
    const tops = [100, 300, 500, 700]; let reads = 0;
    const measure = (i: number) => { reads++; return tops[i]!; };
    expect(readingLineIndex(0, 10, measure)).toBe(-1);
    expect(readingLineIndex(4, 50, measure)).toBe(0);
    expect(readingLineIndex(4, 510, measure)).toBe(2);
    expect(readingLineIndex(4, 750, measure)).toBe(3);
    expect(reads).toBeLessThanOrEqual(6);
  });
  it('tracks the real scroll container and saves the visible position after settling', () => {
    const page = readFileSync('apps/desktop/src/pages/QuranPage.tsx', 'utf8');
    const css = readFileSync('apps/desktop/src/styles.css', 'utf8');
    expect(page).toContain('list.closest<HTMLElement>(".canvas-scroll")');
    expect(page).toContain('listRect.bottom <= top || listRect.top >= bottom');
    expect(page).toContain('setTimeout(() => setLastRead(`${surahId}:${readingVerse}`), 700)');
    expect(page).toContain('aria-label="Reading position"');
    expect(page).toContain('aria-label="Position in surah"');
    expect(css).toContain('.quran-reading-progress { position: sticky;');
  });
});
