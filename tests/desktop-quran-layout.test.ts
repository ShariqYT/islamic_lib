import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const page = readFileSync('apps/desktop/src/pages/QuranPage.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('desktop Quran reading layout', () => {
  it('shows readable surah numbers and untruncated surah metadata', () => {
    expect(css).toContain('.quran-index .surah-number { transform: none;');
    expect(css).toContain('.quran-index .surah-meta small { white-space: normal;');
    expect(page).toContain('id="surah-list-heading"');
    expect(page).toContain('{filtered.length} of {index.length} surahs');
    expect(page).toContain('<span className="surah-arabic" lang="ar" dir="rtl">{surah.name}</span>');
  });
  it('makes planner state and manual completion clear', () => {
    expect(page).toContain('role="progressbar" aria-label="Khatam progress"');
    expect(page).toContain('aria-pressed={planDays === d}');
    expect(page).toContain('aria-pressed={done}');
    expect(page).toContain('Days are checked as you advance past completed portions; you can also mark them manually.');
    expect(page).toContain('toggleKhatamDay(khatamPlan, portion.day)');
    expect(page).toContain('onOpenSurah(khatam.nextPortion!.start.surah, khatam.nextPortion!.start.verse)');
  });
  it('preserves the actual text and keeps reader actions accessible', () => {
    expect(page).toContain('lang="ar" dir="rtl" style={{ fontSize }}>{verse.text}</p>');
    expect(page).toContain('<p className="verse-translation" dir={dir}>{verse.translation}</p>');
    expect(page).toContain('aria-pressed={memorise}');
    expect(page).toContain('aria-pressed={bookmarked}');
    expect(page).toContain('aria-expanded={tafsirOpen === verse.id}');
    expect(css).toContain('.quran-reader .verse-arabic { line-height: 2.15;');
    expect(css).toContain('@container (max-width: 600px)');
  });
  it('resets the reader between surahs and stops old recitation', () => {
    expect(page).toContain('key={openSurah}');
    expect(page).toContain('setPendingVerse(null); setOpenSurah(id);');
    expect(page).toContain('completeThroughSurah(openSurah)');
    expect(page).toContain('if (id === openSurah + 1)');
    expect(page).toContain('if (!node) audioRef.current?.pause();');
    expect(page).toContain('<audio ref={setAudioElement} preload="none" />');
  });
});
