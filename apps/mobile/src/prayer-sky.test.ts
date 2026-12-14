import { describe, expect, it } from 'vitest';
import { prayerSkyPhase } from './prayer-sky';
import type { PrayerSchedule } from '../../desktop/src/services/worship';

const schedule = { sunrise: new Date('2026-01-01T01:30:00Z'), maghrib: new Date('2026-01-01T12:30:00Z') } as PrayerSchedule;
const phase = (iso: string, zone = 'Asia/Kolkata') => prayerSkyPhase(new Date(iso), schedule, zone);
describe('prayer sky', () => {
  it('uses the selected place clock and solar times', () => {
    expect(phase('2026-01-01T01:30:00Z')).toBe('sunrise');
    expect(phase('2026-01-01T06:30:00Z')).toBe('day');
    expect(phase('2026-01-01T12:30:00Z')).toBe('sunset');
    expect(phase('2026-01-01T15:00:00Z')).toBe('night');
    expect(phase('2026-01-01T19:00:00Z')).toBe('midnight');
    expect(phase('2026-01-01T19:00:00Z', 'UTC')).toBe('night');
  });
  it('changes at the twilight boundaries', () => {
    expect(phase('2026-01-01T02:15:00Z')).toBe('sunrise');
    expect(phase('2026-01-01T02:16:00Z')).toBe('day');
    expect(phase('2026-01-01T11:44:00Z')).toBe('day');
    expect(phase('2026-01-01T11:45:00Z')).toBe('sunset');
  });
});
