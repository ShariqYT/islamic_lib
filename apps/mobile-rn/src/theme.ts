/**
 * Static design helpers — artwork gradients, hashing, filename parsing,
 * radii. Theme colors live in src/theme/tokens.ts + src/theme/ThemeContext.tsx
 * (use `useTheme()`). Kept separate so non-React modules (api, player) can
 * import from here safely.
 */
import { FONTS } from './theme/tokens';

export { FONTS };

export const radius = {
  pill: 999,
  card: 16,
  tile: 12,
  input: 12,
  medallion: 999,
} as const;

/** Preset artwork gradients — deterministic pair picked by seed hash. */
export const artGradients: [string, string][] = [
  ['#1D4A38', '#0E241C'],
  ['#3A3454', '#1B1830'],
  ['#25304B', '#141A2C'],
  ['#123B33', '#0A201C'],
  ['#40301A', '#241A0E'],
  ['#331F2C', '#1E1219'],
  ['#1E3326', '#101F16'],
  ['#2E3A1E', '#1A2210'],
];

/** djb2 string hash — stable per track/title. */
export function hashSeed(seed: string): number {
  let h = 5381;
  for (let i = 0; i < seed.length; i++) {
    h = ((h << 5) + h + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function gradientFor(seed: string): [string, string] {
  return artGradients[hashSeed(seed) % artGradients.length];
}

/** "Artist - Title.mp3" → { artist, title } guess; falls back gracefully. */
export function parseFileName(filename: string): { artist: string; title: string } {
  const baseName = filename.replace(/\.[^.]+$/, '').trim();
  const dash = baseName.indexOf(' - ');
  if (dash > 0 && dash < baseName.length - 3) {
    return {
      artist: baseName.slice(0, dash).trim(),
      title: baseName.slice(dash + 3).trim(),
    };
  }
  return { artist: 'Nasheeds', title: baseName };
}
