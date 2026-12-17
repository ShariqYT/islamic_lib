import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextDaily, readReminders, saveReminders } from './reminders';
let value = '';
beforeEach(() => { value = ''; vi.stubGlobal('localStorage', { getItem: () => value || null, setItem: (_key: string, entry: string) => { value = entry; } }); });
describe('daily reminders', () => {
  it('calculates today or tomorrow in local time', () => {
    const now = new Date(2026, 0, 1, 10, 0); expect(nextDaily('11:00', now)?.getDate()).toBe(1); expect(nextDaily('09:00', now)?.getDate()).toBe(2); expect(nextDaily('25:00', now)).toBeNull();
  });
  it('finds the next selected weekday, including the next week', () => { const now = new Date(2026, 0, 1, 10, 0); expect(nextDaily('09:00', now, [4])?.getDate()).toBe(8); expect(nextDaily('12:00', now, [5])?.getDate()).toBe(2); expect(nextDaily('12:00', now, [9])).toBeNull(); });
  it('persists and validates saved entries', () => {
    saveReminders([{ id: '1', title: 'Read', time: '09:00' }]); expect(readReminders()).toHaveLength(1); value = '[{"id":"1","title":"Read","time":"29:00"}]'; expect(readReminders()).toEqual([]);
  });
  it('reports storage failures', () => { vi.stubGlobal('localStorage', { setItem: () => { throw Error(); } }); expect(saveReminders([])).toBe(false); });
});
