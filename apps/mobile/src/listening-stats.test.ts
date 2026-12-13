import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ListeningStats, loadStats } from './listening-stats';
let value: string;
beforeEach(() => { value = ''; vi.stubGlobal('localStorage', { getItem: () => value || null, setItem: (_key: string, content: string) => { value = content; } }); });
describe('listening statistics', () => {
  it('counts play time only while playing and avoids duplicate completions', () => {
    let time = 1000; const tracker = new ListeningStats(vi.fn(), () => time, () => 100);
    tracker.start('id', 'Title'); time += 5000; tracker.pause(); time += 10000; tracker.start('id', 'Title'); time += 2000; tracker.pause(true); tracker.finish(true);
    expect(loadStats()[0]).toMatchObject({ plays: 1, seconds: 7, completed: 1 });
  });
  it('can clear insights', () => { const tracker = new ListeningStats(vi.fn(), () => 1, () => 1); tracker.start('id', 'Title'); tracker.clear(); expect(loadStats()).toEqual([]); });
  it('reports storage errors', () => { const callback = vi.fn(); vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw Error(); } }); const tracker = new ListeningStats(callback, () => 1, () => 1); tracker.start('id', 'Title'); expect(callback).toHaveBeenCalledWith(expect.any(Array), false); });
});
