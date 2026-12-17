import { describe, expect, it } from 'vitest';
import { compassHeading } from './compass';
describe('compass heading', () => {
  it('converts absolute flat orientation to compass heading', () => {
    expect(compassHeading({ alpha: 90, beta: 0, gamma: 0, absolute: true })).toBe(270);
  });
  it('rejects relative, missing, and tilted readings', () => {
    expect(compassHeading({ alpha: 90, beta: 0, gamma: 0, absolute: false })).toBeNull();
    expect(compassHeading({ alpha: 90, beta: 40, gamma: 0, absolute: true })).toBeNull();
    expect(compassHeading({ alpha: null, beta: 0, gamma: 0, absolute: true })).toBeNull();
  });
  it('accepts a valid platform compass heading', () => {
    expect(compassHeading({ alpha: null, beta: 0, gamma: 0, absolute: false, webkitCompassHeading: 12 })).toBe(12);
  });
});
