import { describe, expect, it } from 'vitest';
import { artworkAccent, artworkPlayerStyle, dominantArtworkColor } from './artwork-color';

describe('artwork player colors', () => {
  it('ignores transparent pixels and chooses a representative color', () => {
    expect(dominantArtworkColor([255, 0, 0, 0, 15, 90, 210, 255, 18, 95, 215, 255, 250, 250, 250, 255])).toEqual([17, 93, 213]);
    expect(dominantArtworkColor([255, 0, 0, 0])).toBeNull();
  });
  it('keeps art color but adjusts the atmospheric color for light and dark themes', () => {
    const dark = artworkAccent([10, 30, 60], false);
    const light = artworkAccent([240, 220, 200], true);
    expect(dark.background).toBe('rgb(10 30 60)');
    expect(dark.accent).not.toBe(dark.background);
    expect(dark.ink).toBe('#000000');
    expect(light.background).toBe('rgb(240 220 200)');
    expect(light.accent).not.toBe(light.background);
    expect(light.ink).toBe('#ffffff');
  });
  it('provides artwork atmosphere without overriding theme controls', () => {
    for (const color of [[10, 30, 60], [230, 50, 30]] as [number, number, number][]) {
      const style = artworkPlayerStyle(color, false) as Record<string, string>;
      expect(style['--artwork-color']).toBe(`rgb(${color.join(' ')})`);
      expect(style['--artwork-glow']).toContain('color-mix');
      expect(style).not.toHaveProperty('--accent');
      expect(style).not.toHaveProperty('--accent-ink');
      expect(style).not.toHaveProperty('--accent-glow');
    }
  });
});
