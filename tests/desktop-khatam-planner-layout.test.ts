import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
const page = readFileSync('apps/desktop/src/pages/QuranPage.tsx', 'utf8');
const css = readFileSync('apps/desktop/src/styles.css', 'utf8');

describe('khatam planner presentation', () => {
  it('separates the schedule from the next unfinished portion', () => {
    expect(page).toContain('Schedule <b>Day {khatam.scheduledDay} of {khatamPlan.days}</b>');
    expect(page).toContain('NEXT UNFINISHED PORTION · DAY {khatam.nextPortion.day}');
    expect(page).toContain('Pages {khatam.nextPortion.fromPage}–{khatam.nextPortion.toPage}');
    expect(page).toContain('onOpenSurah(khatam.nextPortion!.start.surah, khatam.nextPortion!.start.verse)');
    expect(page).toContain('All portions completed');
  });
  it('keeps completion and scheduled-day controls understandable', () => {
    expect(page).toContain('role="progressbar" aria-label="Khatam progress"');
    expect(page).toContain('aria-pressed={done}');
    expect(page).toContain('<span>{portion.day}</span>{done && <Check');
    expect(page).toContain('toggleKhatamDay(khatamPlan, portion.day)');
    expect(page).toContain('Scheduled day {khatam.scheduledDay}');
    expect(page).toContain('Cancel plan');
  });
  it('offers an accessible setup and a narrow layout', () => {
    expect(page).toContain('role="group" aria-label="Choose plan duration"');
    expect(page).toContain('aria-pressed={planDays === d}');
    expect(page).toContain('604 / planDays');
    expect(css).toContain('.khatam-overview { display: grid;');
    expect(css).toContain('@container (max-width: 650px)');
    expect(css).toContain('.khatam-day.scheduled { box-shadow:');
  });
});
