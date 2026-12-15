import type { ThemeId, SurfaceMaterial } from "../types";

export type ThemeChoice = {
  id: ThemeId;
  name: string;
  mode: "dark" | "light";
  hint: string;
  swatches: string[];
  /** Accent auto-paired when this atmosphere is picked. */
  accent: string;
};

/** The 16 atmospheres, grouped by mode. Single source of truth shared by
 * the settings page and the appearance resolver. */
export const themes: ThemeChoice[] = [
  { id: "watermelon", name: "Watermelon", mode: "dark", hint: "Signature deep rose", swatches: ["#160f14", "#261a22", "#ff7182"] , accent: "#ff7182" },
  { id: "midnight", name: "Midnight", mode: "dark", hint: "Violet-tinted slate", swatches: ["#0d0f16", "#1a1e2b", "#b8a6ff"] , accent: "#b8a6ff" },
  { id: "obsidian", name: "Obsidian", mode: "dark", hint: "Neutral studio black", swatches: ["#0a0b0d", "#171a1f", "#c3c9cf"] , accent: "#c3c9cf" },
  { id: "aurora", name: "Aurora", mode: "dark", hint: "Teal boreal glow", swatches: ["#081314", "#12282a", "#8dd6c7"] , accent: "#8dd6c7" },
  { id: "dune", name: "Dune", mode: "dark", hint: "Warm desert sand", swatches: ["#17120c", "#292117", "#d4ad78"] , accent: "#d4ad78" },
  { id: "rose", name: "Rosewood", mode: "dark", hint: "Plum and petals", swatches: ["#150d12", "#271720", "#fa8baf"] , accent: "#fa8baf" },
  { id: "ocean", name: "Ocean", mode: "dark", hint: "Deep sea blues", swatches: ["#07101a", "#112534", "#79c8ee"] , accent: "#79c8ee" },
  { id: "amethyst", name: "Amethyst", mode: "dark", hint: "Royal violet dust", swatches: ["#0d0b17", "#1c1830", "#bd9aff"] , accent: "#bd9aff" },
  { id: "forest", name: "Forest", mode: "dark", hint: "Moss and pine", swatches: ["#08130e", "#12291f", "#90cda7"] , accent: "#90cda7" },
  { id: "indigo", name: "Indigo", mode: "dark", hint: "Night velvet blue", swatches: ["#0a0d1c", "#161c36", "#8ea2ff"] , accent: "#8ea2ff" },
  { id: "ember", name: "Ember", mode: "dark", hint: "Smouldering coals", swatches: ["#150c0a", "#281915", "#ff9a5a"] , accent: "#ff9a5a" },
  { id: "mint", name: "Mint", mode: "dark", hint: "Cool emerald neon", swatches: ["#07140f", "#112b22", "#6fe0c0"] , accent: "#6fe0c0" },
  { id: "paper", name: "Paper", mode: "light", hint: "Warm archival stock", swatches: ["#f3f0ea", "#ffffff", "#7563a8"] , accent: "#7563a8" },
  { id: "mist", name: "Mist", mode: "light", hint: "Cool daylight haze", swatches: ["#eef2f6", "#ffffff", "#587b9b"] , accent: "#587b9b" },
  { id: "ivory", name: "Ivory", mode: "light", hint: "Beeswax and gold", swatches: ["#f6f1e7", "#ffffff", "#a07b39"] , accent: "#a07b39" },
  { id: "rose-light", name: "Rose Silk", mode: "light", hint: "Blush studio white", swatches: ["#fbf0f3", "#ffffff", "#b85d78"] , accent: "#b85d78" },
];

export const themeMode = (id: ThemeId): "dark" | "light" =>
  themes.find((t) => t.id === id)?.mode ?? "dark";

/** Accent that belongs to an atmosphere — picked automatically when a
 * theme is chosen so the room, the glow and the controls agree. */
export const themeAccent = (id: ThemeId): string =>
  themes.find((t) => t.id === id)?.accent ?? "#ff7182";

export const DEFAULT_DARK_THEME: ThemeId = "watermelon";
export const DEFAULT_LIGHT_THEME: ThemeId = "mist";

export const surfaceMaterials: { id: SurfaceMaterial; name: string; detail: string }[] = [
  { id: "soft", name: "Soft", detail: "Quiet solid surfaces" },
  { id: "glass", name: "Glass", detail: "Transparent layered panes" },
  { id: "acrylic", name: "Acrylic", detail: "Tinted blur, like the OS" },
  { id: "frost", name: "Frost", detail: "Diffused, cool panels" },
  { id: "clay", name: "Clay", detail: "Soft raised surfaces" },
  { id: "paper", name: "Paper", detail: "Flat matte ink on stock" },
  { id: "prismatic", name: "Prismatic", detail: "Accent-lit translucent panels" },
  { id: "slate", name: "Slate", detail: "Subtle graphite-toned panels" },
  { id: "walnut", name: "Walnut", detail: "Warm, wood-toned panels" },
];
