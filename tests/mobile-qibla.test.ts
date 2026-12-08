import { describe, expect, it } from 'vitest';
import { Coordinates, Qibla } from 'adhan';
import { distanceToKaaba, normalizeDegrees, qiblaBearingFrom } from '../apps/mobile-rn/src/qiblaMath';

describe('mobile Qibla bearing', () => {
  it('matches adhan across locations and the international date line', () => {
    for (const [lat, lon] of [[25.3176, 82.9739], [51.5074, -0.1278], [40.7128, -74.006], [-33.8688, 151.2093], [0, -179]]) {
      expect(qiblaBearingFrom(lat, lon)).toBeCloseTo(Qibla(new Coordinates(lat, lon)), 2);
      expect(distanceToKaaba(lat, lon)).toBeGreaterThan(0);
    }
  });
  it('normalizes angles across north', () => {
    expect(normalizeDegrees(-1)).toBe(359);
    expect(normalizeDegrees(361)).toBe(1);
  });
});
