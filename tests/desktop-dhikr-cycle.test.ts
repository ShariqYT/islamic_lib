import { describe, expect, it } from 'vitest';
import { countDhikr, changeDhikrTarget, completedDhikr } from '../apps/desktop/src/lib/dhikrCycle';
const ids = ['a', 'b', 'c'];
const fresh = { presetId: 'a', target: 2, counts: {}, completed: [] as string[] };
describe('desktop dhikr cycle', () => {
  it('caps counts and advances to the next unfinished remembrance', () => {
    const first = countDhikr(fresh, ids);
    const second = countDhikr(first, ids);
    expect(second.counts.a).toBe(2);
    expect(second.presetId).toBe('b');
    expect(second.completed).toEqual(['a']);
    const all = countDhikr(countDhikr(countDhikr(countDhikr(second, ids), ids), ids), ids);
    expect(all.completed).toEqual(ids);
    expect(countDhikr(all, ids)).toEqual(all);
  });
  it('recognizes legacy over-counts without losing them and keeps completed items when target increases', () => {
    const old = { ...fresh, counts: { a: 8 }, presetId: 'a' };
    expect(completedDhikr(old, ids)).toEqual(['a']);
    expect(countDhikr(old, ids)).toEqual(old);
    const changed = changeDhikrTarget(old, ids, 1);
    expect(changed.presetId).toBe('b');
    expect(changeDhikrTarget(changed, ids, 100).completed).toEqual(['a']);
    expect(changed.counts.a).toBe(8);
  });
});
