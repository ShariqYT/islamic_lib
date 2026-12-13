import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readQuranState, writeQuranState } from './quran-tools';

let data = '';
beforeEach(() => {
  data = '';
  vi.stubGlobal('localStorage', { getItem: () => data || null, setItem: (_key: string, value: string) => { data = value; } });
});
describe('reading progress', () => {
  it('persists bookmarks and reading plan progress', () => {
    const state = { bookmarks: [{ surah: 1, verse: 2 }], plan: { days: 30, startDate: '2026-01-01', done: [1, 2], createdAt: 1 } };
    expect(writeQuranState(state)).toBe(true);
    expect(readQuranState()).toEqual(state);
  });
  it('rejects malformed stored values and bounds progress', () => {
    data = JSON.stringify({ bookmarks: [{ surah: 115, verse: 1 }, { surah: 1, verse: 1 }], plan: { days: 7, startDate: '2026-01-01', done: [1, 1, 9, -1], createdAt: 1 } });
    expect(readQuranState()).toEqual({ bookmarks: [{ surah: 1, verse: 1 }], plan: { days: 7, startDate: '2026-01-01', done: [1], createdAt: 1 } });
    data = '{'; expect(readQuranState()).toEqual({ bookmarks: [], plan: null });
  });
  it('reports when the device cannot save progress', () => {
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('quota'); } });
    expect(writeQuranState({ bookmarks: [], plan: null })).toBe(false);
  });
});
