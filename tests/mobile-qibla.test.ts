import { describe, expect, it } from 'vitest';
import { Coordinates, Qibla } from 'adhan';
import { compassPoint, distanceToKaabaKm, qiblaDirection } from '../apps/desktop/src/services/worship';

describe('Android shared Qibla service', () => {
  it('matches adhan across locations and the international date line', () => {
    for (const [lat, lon] of [[25.3176, 82.9739], [51.5074, -0.1278], [40.7128, -74.006], [-33.8688, 151.2093], [0, -179]]) {
      expect(qiblaDirection(lat, lon)).toBeCloseTo(Qibla(new Coordinates(lat, lon)), 2);
      expect(distanceToKaabaKm(lat, lon)).toBeGreaterThan(0);
    }
  });
  it('normalizes compass point angles across north', () => {
    expect(compassPoint(-1)).toBe('N');
    expect(compassPoint(361)).toBe('N');
  });
});
