import { describe, expect, it } from 'vitest';
import { artworkAccent, dominantArtworkColor } from './artwork-color';

describe('artwork player colors', () => {
  it('ignores transparent pixels and chooses a representative color', () => {
    expect(dominantArtworkColor([255, 0, 0, 0, 15, 90, 210, 255, 18, 95, 215, 255, 250, 250, 250, 255])).toEqual([17, 93, 213]);
    expect(dominantArtworkColor([255, 0, 0, 0])).toBeNull();
  });
  it('keeps art color but adjusts the control accent for light and dark themes', () => {
    const dark = artworkAccent([10, 30, 60], false);
    const light = artworkAccent([240, 220, 200], true);
    expect(dark.background).toBe('rgb(10 30 60)');
    expect(dark.accent).not.toBe(dark.background);
    expect(dark.ink).toBe('#000000');
    expect(light.background).toBe('rgb(240 220 200)');
    expect(light.accent).not.toBe(light.background);
    expect(light.ink).toBe('#ffffff');
  });
});
