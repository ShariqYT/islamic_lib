import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ListeningStats, loadStats } from './listening-stats';
let values: Record<string, string>;
beforeEach(() => { values = {}; vi.stubGlobal('localStorage', { getItem: (key: string) => values[key] ?? null, setItem: (key: string, content: string) => { values[key] = content; } }); });
describe('listening statistics', () => {
  it('counts play time only while playing and avoids duplicate completions', () => {
    let time = 1000; const tracker = new ListeningStats(vi.fn(), () => time, () => 100);
    tracker.start('id', 'Title'); time += 5000; tracker.pause(); time += 10000; tracker.start('id', 'Title'); time += 2000; tracker.pause(true); tracker.finish(true);
    expect(loadStats()[0]).toMatchObject({ plays: 1, seconds: 7, completed: 1 });
    expect(JSON.parse(values['islamiclib-mobile-listening-sessions-v1']!).activeSeconds).toBe(7);
  });
  it('can clear insights', () => { const tracker = new ListeningStats(vi.fn(), () => 1, () => 1); tracker.start('id', 'Title'); tracker.clear(); expect(loadStats()).toEqual([]); });
  it('reports storage errors', () => { const callback = vi.fn(); vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => { throw Error(); } }); const tracker = new ListeningStats(callback, () => 1, () => 1); tracker.start('id', 'Title'); expect(callback).toHaveBeenCalledWith(expect.any(Array), false, expect.any(Array)); });
});
