/**
 * IslamicLib Player — design tokens.
 * Ported from the Kotlin app's ThemePalette + the redesigned mobile UI.
 * Emerald is the default and only fully-tuned palette in this build.
 */
export const palette = {
  base: '#08110D',
  surface: '#0E1B15',
  surface2: '#152B21',
  surface3: '#1D362A',
  surfaceElev: '#16211D',
  line: '#1E2B26',
  lineStrong: '#2B3B34',
  text: '#EDE8DA',
  muted: '#8FAF9C',
  tertiary: '#5F7A6B',
  accent: '#3FD6A4',
  onAccent: '#06231A',
  gold: '#D8B56B',
} as const;

export const radius = {
  pill: 999,
  card: 16,
  tile: 12,
  input: 23,
  medallion: 11,
} as const;

export const serif = 'serif';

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
