import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readLibraryView, saveLibraryView } from './library-browse';
let values: Record<string, string>;
beforeEach(() => { values = {}; vi.stubGlobal('localStorage', { getItem: (key: string) => values[key] ?? null, setItem: (key: string, value: string) => { values[key] = value; } }); });
describe('library view persistence', () => {
  it('restores the selected layout, sort and grouping', () => {
    expect(saveLibraryView({ grid: true, sort: 'artist', group: 'album' })).toBe(true);
    expect(readLibraryView()).toEqual({ grid: true, sort: 'artist', group: 'album' });
  });
  it('safely falls back for invalid or inaccessible storage', () => {
    values['islamiclib-mobile-library-view-v1'] = '{"grid":"yes","sort":"bad","group":"bad"}';
    expect(readLibraryView()).toEqual({ grid: false, sort: 'recent', group: 'none' });
    vi.stubGlobal('localStorage', { getItem: () => { throw Error(); }, setItem: () => { throw Error(); } });
    expect(readLibraryView()).toEqual({ grid: false, sort: 'recent', group: 'none' });
    expect(saveLibraryView({ grid: false, sort: 'recent', group: 'none' })).toBe(false);
  });
});
