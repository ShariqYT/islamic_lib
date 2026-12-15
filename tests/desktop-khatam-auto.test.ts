import { describe, expect, it } from 'vitest';
import { completeKhatamRange, globalVerseNumber, khatamPortions } from '../apps/desktop/src/services/quran';
import type { KhatamPlan } from '../apps/desktop/src/types';
const plan: KhatamPlan = { days: 30, startDate: '2026-01-01', done: [], createdAt: 42 };
const portions = khatamPortions(plan.days);

describe('automatic khatam completion', () => {
  it('does not mark a portion until its last verse has been passed', () => {
    expect(completeKhatamRange(plan, portions[0]!.startId, globalVerseNumber(2, 1) - 1)).toBe(plan);
    expect(completeKhatamRange(plan, portions[0]!.startId, portions[0]!.endId - 1)).toBe(plan);
    expect(completeKhatamRange(plan, portions[0]!.startId, portions[0]!.endId).done).toEqual([1]);
  });
  it('marks each fully traversed portion without toggling existing days', () => {
    const existing = { ...plan, done: [1] };
    expect(completeKhatamRange(existing, portions[0]!.startId, portions[2]!.endId).done).toEqual([1, 2, 3]);
    expect(existing.done).toEqual([1]);
    expect(completeKhatamRange(existing, portions[0]!.startId, portions[0]!.endId)).toBe(existing);
  });
  it('does not credit a portion when reading began in its middle', () => {
    expect(completeKhatamRange(plan, portions[0]!.startId + 1, portions[0]!.endId).done).toEqual([]);
    expect(completeKhatamRange(plan, portions[1]!.startId, portions[1]!.endId).done).toEqual([2]);
    expect(completeKhatamRange(plan, 0, 6236)).toBe(plan);
    expect(completeKhatamRange(plan, 300, 299)).toBe(plan);
  });
  it('allows the last portion to be completed at the end of surah 114', () => {
    const last = portions.at(-1)!;
    expect(completeKhatamRange(plan, last.startId, globalVerseNumber(115, 1) - 1).done).toEqual([30]);
  });
});
