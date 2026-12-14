import { describe, expect, it } from 'vitest';
import { buildInsights } from './insights-model';
import type { LocalRecording } from './library';
const library = [{ id: 'a', artist: 'Voice', album: 'Album', favorite: true }, { id: 'b', artist: 'Voice', album: 'Album', favorite: false }] as LocalRecording[];
const stat = (id: string, plays: number, seconds: number, lastPlayed: number) => ({ id, title: id, plays, seconds, lastPlayed, completed: 0 });
describe('desktop-aligned insights', () => {
  it('counts history separately from the currently explored library and ranks by time then plays', () => {
    const data = buildInsights([stat('b', 2, 60, 50), stat('a', 1, 60, 30), { ...stat('old', 5, 120, 70), artist: 'Archived voice' }], library);
    expect(data.plays).toBe(8); expect(data.seconds).toBe(240); expect(data.average).toBe(30);
    expect(data.completion).toBe(100); expect(data.favorites).toBe(1);
    expect(data.top.map((item) => item.id)).toEqual(['old', 'b', 'a']);
    expect(data.reciters).toEqual([{ name: 'Archived voice', seconds: 120 }, { name: 'Voice', seconds: 120 }]);
    expect(data.albums).toEqual([{ name: 'Album', seconds: 120 }]);
    expect(data.recent.map((item) => item.id)).toEqual(['old', 'b', 'a']);
  });
  it('does not invent values for an empty library', () => { expect(buildInsights([], [])).toMatchObject({ plays: 0, seconds: 0, average: 0, completion: 0, top: [] }); });
});
