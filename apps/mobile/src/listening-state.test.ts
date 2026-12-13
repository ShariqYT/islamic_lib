import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addRecent, readQueue, readRecent, saveQueue, saveRecent } from './listening-state';
let stored: Record<string, string>;
beforeEach(() => { stored = {}; vi.stubGlobal('localStorage', { getItem: (key: string) => stored[key] ?? null, setItem: (key: string, value: string) => { stored[key] = value; } }); });
describe('local queue and listening history', () => {
  it('restores queue order and duplicates', () => { expect(saveQueue(['a', 'b', 'a'])).toBe(true); expect(readQueue()).toEqual(['a', 'b', 'a']); });
  it('puts the most recently played recording first', () => { const ids = addRecent(['a', 'b'], 'b'); expect(ids).toEqual(['b', 'a']); saveRecent(ids); expect(readRecent()).toEqual(ids); });
  it('ignores malformed stored data and reports write failures', () => { stored['islamiclib-mobile-queue-v1'] = '{'; expect(readQueue()).toEqual([]); vi.stubGlobal('localStorage', { setItem: () => { throw Error(); } }); expect(saveRecent([])).toBe(false); });
});
