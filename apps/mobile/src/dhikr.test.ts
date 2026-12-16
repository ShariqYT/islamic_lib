import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readDhikr, saveDhikr } from './dhikr';
let stored = '';
beforeEach(() => { stored = ''; vi.stubGlobal('localStorage', { getItem: () => stored || null, setItem: (_key: string, value: string) => { stored = value; } }); });
describe('dhikr preferences', () => {
  it('persists counts for separate phrases', () => { const value = { presetId: 'subhanallah', target: 99, counts: { subhanallah: 42, tahlil: 5 }, completed: [] }; expect(saveDhikr(value)).toBe(true); expect(readDhikr()).toEqual(value); });
  it('ignores invalid saved values', () => { stored = JSON.stringify({ presetId: 'unknown', target: -1, counts: { subhanallah: -1, tahlil: 3.5, unknown: 5 } }); expect(readDhikr()).toEqual({ presetId: 'subhanallah', target: 33, counts: {}, completed: [] }); });
  it('advances legacy progress beyond a target without deleting the old count', () => { stored = JSON.stringify({ presetId: 'subhanallah', target: 33, counts: { subhanallah: 41 } }); expect(readDhikr()).toEqual({ presetId: 'alhamdulillah', target: 33, counts: { subhanallah: 41 }, completed: ['subhanallah'] }); });
  it('reports storage failure', () => { vi.stubGlobal('localStorage', { setItem: () => { throw Error(); } }); expect(saveDhikr({ presetId: 'subhanallah', target: 33, counts: {}, completed: [] })).toBe(false); });
});
