/**
 * IslamicLib Player — desktop-parity design tokens.
 * Exact port of the Tauri desktop's LUMEN system: 16 atmospheres,
 * 9 surface materials, hairline derivation and accent softs.
 * Source of truth: apps/desktop/src/styles.css [data-theme]/[data-material]
 * and apps/desktop/src/lib/themes.ts.
 */

export type ThemeId =
  | 'watermelon' | 'midnight' | 'obsidian' | 'aurora' | 'dune' | 'rose' | 'ocean' | 'amethyst'
  | 'forest' | 'indigo' | 'ember' | 'mint'
  | 'paper' | 'mist' | 'ivory' | 'rose-light';

export type ThemeMode = 'dark' | 'light';
export type AppearanceMode = 'system' | 'light' | 'dark';
export type SurfaceMaterial =
  | 'soft' | 'glass' | 'acrylic' | 'frost' | 'clay' | 'paper' | 'prismatic' | 'slate' | 'walnut';

export interface Atmosphere {
  id: ThemeId;
  name: string;
  mode: ThemeMode;
  hint: string;
  swatches: [string, string, string];
  accent: string;
  bg: string;
  bgElev: string;
  surface: string;
  surface2: string;
  surface3: string;
  text: string;
  text2: string;
  text3: string;
}

/** 16 atmospheres — exact palettes from styles.css. */
export const ATMOSPHERES: Atmosphere[] = [
  { id: 'watermelon', name: 'Watermelon', mode: 'dark', hint: 'Signature deep rose', swatches: ['#160f14', '#261a22', '#ff7182'], accent: '#ff7182', bg: '#160f14', bgElev: '#1e151b', surface: '#261a22', surface2: '#2f2129', surface3: '#3a2830', text: '#f4e9ec', text2: '#c4adb4', text3: '#8a7178' },
  { id: 'midnight', name: 'Midnight', mode: 'dark', hint: 'Violet-tinted slate', swatches: ['#0d0f16', '#1a1e2b', '#b8a6ff'], accent: '#b8a6ff', bg: '#0d0f16', bgElev: '#131622', surface: '#1a1e2b', surface2: '#232838', surface3: '#2c3346', text: '#ece9f5', text2: '#a9a3c4', text3: '#6f6a8c' },
  { id: 'obsidian', name: 'Obsidian', mode: 'dark', hint: 'Neutral studio black', swatches: ['#0a0b0d', '#171a1f', '#c3c9cf'], accent: '#c3c9cf', bg: '#0a0b0d', bgElev: '#111317', surface: '#171a1f', surface2: '#1e2228', surface3: '#272c34', text: '#eef1f4', text2: '#9aa3ad', text3: '#626b75' },
  { id: 'aurora', name: 'Aurora', mode: 'dark', hint: 'Teal boreal glow', swatches: ['#081314', '#12282a', '#8dd6c7'], accent: '#8dd6c7', bg: '#081314', bgElev: '#0e1c1d', surface: '#12282a', surface2: '#183639', surface3: '#1f4649', text: '#e6f3f1', text2: '#9fc4bf', text3: '#6a928e' },
  { id: 'dune', name: 'Dune', mode: 'dark', hint: 'Warm desert sand', swatches: ['#17120c', '#292117', '#d4ad78'], accent: '#d4ad78', bg: '#17120c', bgElev: '#1f1810', surface: '#292117', surface2: '#34291c', surface3: '#403326', text: '#f3ead9', text2: '#c4b29a', text3: '#8a7860' },
  { id: 'rose', name: 'Rosewood', mode: 'dark', hint: 'Plum and petals', swatches: ['#150d12', '#271720', '#fa8baf'], accent: '#fa8baf', bg: '#150d12', bgElev: '#1d1219', surface: '#271720', surface2: '#33222c', surface3: '#3f2c38', text: '#f6e7ec', text2: '#cdb2bc', text3: '#8c717c' },
  { id: 'ocean', name: 'Ocean', mode: 'dark', hint: 'Deep sea blues', swatches: ['#07101a', '#112534', '#79c8ee'], accent: '#79c8ee', bg: '#07101a', bgElev: '#0c1a26', surface: '#112534', surface2: '#183447', surface3: '#1f4359', text: '#e6f1f8', text2: '#9bb8cc', text3: '#6789a0' },
  { id: 'amethyst', name: 'Amethyst', mode: 'dark', hint: 'Royal violet dust', swatches: ['#0d0b17', '#1c1830', '#bd9aff'], accent: '#bd9aff', bg: '#0d0b17', bgElev: '#141121', surface: '#1c1830', surface2: '#252040', surface3: '#312c52', text: '#ece6f7', text2: '#aba0d4', text3: '#756a9c' },
  { id: 'forest', name: 'Forest', mode: 'dark', hint: 'Moss and pine', swatches: ['#08130e', '#12291f', '#90cda7'], accent: '#90cda7', bg: '#08130e', bgElev: '#0d1c16', surface: '#12291f', surface2: '#1a3a2c', surface3: '#234b3b', text: '#e8f3ec', text2: '#9cc4ab', text3: '#6a927d' },
  { id: 'indigo', name: 'Indigo', mode: 'dark', hint: 'Night velvet blue', swatches: ['#0a0d1c', '#161c36', '#8ea2ff'], accent: '#8ea2ff', bg: '#0a0d1c', bgElev: '#101426', surface: '#161c36', surface2: '#1e2547', surface3: '#29335f', text: '#e9ecf8', text2: '#a3aacf', text3: '#70779c' },
  { id: 'ember', name: 'Ember', mode: 'dark', hint: 'Smouldering coals', swatches: ['#150c0a', '#281915', '#ff9a5a'], accent: '#ff9a5a', bg: '#150c0a', bgElev: '#1d120e', surface: '#281915', surface2: '#33211c', surface3: '#41302a', text: '#f6e8e0', text2: '#cbb0a2', text3: '#8c7164' },
  { id: 'mint', name: 'Mint', mode: 'dark', hint: 'Cool emerald neon', swatches: ['#07140f', '#112b22', '#6fe0c0'], accent: '#6fe0c0', bg: '#07140f', bgElev: '#0c1d16', surface: '#112b22', surface2: '#17392e', surface3: '#1f4b3b', text: '#e6f4ee', text2: '#9cc8b8', text3: '#6a9384' },
  { id: 'paper', name: 'Paper', mode: 'light', hint: 'Warm archival stock', swatches: ['#f3f0ea', '#ffffff', '#7563a8'], accent: '#7563a8', bg: '#f3f0ea', bgElev: '#ece8df', surface: '#ffffff', surface2: '#f1ece2', surface3: '#e3ddd1', text: '#2a2620', text2: '#6c6457', text3: '#9a9183' },
  { id: 'mist', name: 'Mist', mode: 'light', hint: 'Cool daylight haze', swatches: ['#eef2f6', '#ffffff', '#587b9b'], accent: '#587b9b', bg: '#eef2f6', bgElev: '#e3e9ef', surface: '#ffffff', surface2: '#e6edf3', surface3: '#d6e0e9', text: '#25313c', text2: '#5d7384', text3: '#8a9aa6' },
  { id: 'ivory', name: 'Ivory', mode: 'light', hint: 'Beeswax and gold', swatches: ['#f6f1e7', '#ffffff', '#a07b39'], accent: '#a07b39', bg: '#f6f1e7', bgElev: '#eee7d8', surface: '#ffffff', surface2: '#f0e8d6', surface3: '#e4d9c2', text: '#33291a', text2: '#726551', text3: '#9c8f78' },
  { id: 'rose-light', name: 'Rose Silk', mode: 'light', hint: 'Blush studio white', swatches: ['#fbf0f3', '#ffffff', '#b85d78'], accent: '#b85d78', bg: '#fbf0f3', bgElev: '#f3dee4', surface: '#ffffff', surface2: '#f4e1e8', surface3: '#e8d0da', text: '#3a2229', text2: '#7d5a64', text3: '#a8818c' },
];

export const DEFAULT_DARK_THEME: ThemeId = 'watermelon';
export const DEFAULT_LIGHT_THEME: ThemeId = 'mist';
export const DEFAULT_ACCENT = '#ff7182';
export const DEFAULT_MATERIAL: SurfaceMaterial = 'acrylic';
export const DEFAULT_APPEARANCE_MODE: AppearanceMode = 'system';

export const atmosphereById = (id: ThemeId): Atmosphere =>
  ATMOSPHERES.find((a) => a.id === id) ?? ATMOSPHERES[0];
export const themeMode = (id: ThemeId): ThemeMode => atmosphereById(id).mode;
export const themeAccent = (id: ThemeId): string => atmosphereById(id).accent;

/** Curated accent row + every atmosphere accent — same as desktop settings. */
export const ALL_ACCENTS: string[] = Array.from(
  new Set([
    '#ff7182', '#f39c6b', '#e5c07b', '#a7d78f', '#8dd6c7',
    '#79c8ee', '#b8a6ff', '#fa8baf', '#6fe0c0', '#bd9aff',
    ...ATMOSPHERES.map((t) => t.accent),
  ]),
);

export const SURFACE_MATERIALS: { id: SurfaceMaterial; name: string; detail: string }[] = [
  { id: 'soft', name: 'Soft', detail: 'Quiet solid surfaces' },
  { id: 'glass', name: 'Glass', detail: 'Transparent layered panes' },
  { id: 'acrylic', name: 'Acrylic', detail: 'Tinted blur, like the OS' },
  { id: 'frost', name: 'Frost', detail: 'Diffused, cool panels' },
  { id: 'clay', name: 'Clay', detail: 'Soft raised surfaces' },
  { id: 'paper', name: 'Paper', detail: 'Flat matte ink on stock' },
  { id: 'prismatic', name: 'Prismatic', detail: 'Iridescent edge-light panes' },
  { id: 'slate', name: 'Slate', detail: 'Deep etched graphite slabs' },
  { id: 'walnut', name: 'Walnut', detail: 'Warm wood-grain panels' },
];

/* ---------- color math (emulates CSS color-mix / compositing) ---------- */

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const toHex2 = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');

/** mix(a, b, t) — t fraction of b. */
export function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a), B = hexToRgb(b);
  return `#${toHex2(A[0] + (B[0] - A[0]) * t)}${toHex2(A[1] + (B[1] - A[1]) * t)}${toHex2(A[2] + (B[2] - A[2]) * t)}`;
}

/** Alpha-composite `top` (with alpha `alpha`) over opaque `bottom`. */
export function flatten(top: string, alpha: number, bottom: string): string {
  const T = hexToRgb(top), B = hexToRgb(bottom);
  return `#${
    toHex2(B[0] + (T[0] - B[0]) * alpha)
  }${toHex2(B[1] + (T[1] - B[1]) * alpha)}${toHex2(B[2] + (T[2] - B[2]) * alpha)}`;
}

/* ---------- material resolution ---------- */

export interface MaterialSurfaces {
  /** Flat (chip/stat/inline use) colors — approximations of translucency composited over bgElev. */
  surface: string;
  surface2: string;
  surface3: string;
  /** Card treatment knobs consumed by <Surface/>. */
  card: 'soft' | 'glass' | 'acrylic' | 'frost' | 'clay' | 'paper' | 'prismatic' | 'slate' | 'walnut';
  /** Ambient glow blobs rendered behind everything (accent-tinted). */
  ambient: { color: string; x: number; y: number; size: number }[] | null;
}

export function resolveMaterial(
  base: Atmosphere,
  material: SurfaceMaterial,
  accent: string,
): MaterialSurfaces {
  const t = base.text;
  const elev = base.bgElev;
  switch (material) {
    case 'soft':
      return { surface: base.surface, surface2: base.surface2, surface3: base.surface3, card: 'soft', ambient: null };
    case 'glass':
      return {
        surface: flatten(t, 0.045, elev),
        surface2: flatten(t, 0.07, elev),
        surface3: flatten(t, 0.105, elev),
        card: 'glass',
        ambient: [
          { color: withAlpha(accent, 0.11), x: 0.72, y: -0.16, size: 460 },
          { color: withAlpha(accent, 0.08), x: -0.22, y: 1.12, size: 440 },
        ],
      };
    case 'acrylic':
      return {
        surface: flatten(accent, 0.05, flatten(t, 0.05, elev)),
        surface2: flatten(accent, 0.065, flatten(t, 0.075, elev)),
        surface3: flatten(accent, 0.08, flatten(t, 0.11, elev)),
        card: 'acrylic',
        ambient: [
          { color: withAlpha(accent, 0.11), x: 0.72, y: -0.16, size: 460 },
          { color: withAlpha(accent, 0.08), x: -0.22, y: 1.12, size: 440 },
        ],
      };
    case 'frost':
      return {
        surface: flatten('#9db8d8', 0.065, elev),
        surface2: flatten('#9db8d8', 0.095, elev),
        surface3: flatten('#9db8d8', 0.13, elev),
        card: 'frost',
        ambient: [
          { color: withAlpha('#8fb4dc', 0.12), x: 0.72, y: -0.16, size: 460 },
          { color: withAlpha('#8fb4dc', 0.09), x: -0.22, y: 1.12, size: 440 },
        ],
      };
    case 'clay':
      return { surface: base.surface, surface2: base.surface2, surface3: base.surface3, card: 'clay', ambient: null };
    case 'paper':
      return {
        surface: elev,
        surface2: flatten(t, 0.06, elev),
        surface3: flatten(t, 0.1, elev),
        card: 'paper',
        ambient: null,
      };
    case 'prismatic':
      return {
        surface: flatten('#8dd6c7', 0.04, flatten(t, 0.05, elev)),
        surface2: flatten('#fa8baf', 0.05, flatten(t, 0.075, elev)),
        surface3: flatten(accent, 0.08, flatten(t, 0.11, elev)),
        card: 'prismatic',
        ambient: [
          { color: withAlpha('#8dd6c7', 0.1), x: 0.74, y: -0.14, size: 420 },
          { color: withAlpha('#fa8baf', 0.09), x: -0.2, y: 1.08, size: 430 },
          { color: withAlpha(accent, 0.12), x: 0.3, y: 1.22, size: 400 },
        ],
      };
    case 'slate':
      return {
        surface: flatten('#878d98', 0.045, elev),
        surface2: flatten('#878d98', 0.075, elev),
        surface3: flatten('#878d98', 0.115, elev),
        card: 'slate',
        ambient: [{ color: withAlpha('#9aa3b2', 0.07), x: 0.5, y: -0.28, size: 520 }],
      };
    case 'walnut':
      return {
        surface: flatten('#b98d5f', 0.06, elev),
        surface2: flatten('#b98d5f', 0.095, elev),
        surface3: flatten('#b98d5f', 0.135, elev),
        card: 'walnut',
        ambient: [
          { color: withAlpha('#b98d5f', 0.14), x: 0.78, y: -0.14, size: 440 },
          { color: withAlpha('#6e4f30', 0.16), x: -0.2, y: 1.1, size: 430 },
        ],
      };
  }
}

/* ---------- resolved theme consumed by components ---------- */

export interface ResolvedTheme {
  atmosphere: Atmosphere;
  themeId: ThemeId;
  mode: ThemeMode;
  appearanceMode: AppearanceMode;
  accent: string;
  onAccent: string;
  material: SurfaceMaterial;
  /** Material-resolved surfaces. */
  surface: string;
  surface2: string;
  surface3: string;
  /** Elevated card base (bgElev) — used for sheets/modals over content. */
  bgElev: string;
  bg: string;
  text: string;
  text2: string;
  text3: string;
  /** Hairlines (text @ 9% / 17%). */
  line: string;
  lineStrong: string;
  accentSoft12: string;
  accentSoft20: string;
  accentGlow: string;
  /** Desktop .btn-primary text. */
  danger: string;
  fonts: {
    ui: string;
    uiMedium: string;
    uiSemiBold: string;
    uiBold: string;
    arabic: string;
  };
  ambient: MaterialSurfaces['ambient'];
}

export const FONTS = {
  ui: 'Inter-Regular',
  uiMedium: 'Inter-Medium',
  uiSemiBold: 'Inter-SemiBold',
  uiBold: 'Inter-Bold',
  arabic: 'AmiriQuran-Regular',
} as const;
