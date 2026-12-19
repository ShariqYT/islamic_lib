/**
 * Single source of truth for the canvas visualizer modes.
 * Used by the Settings picker, the Zen mode cycle button and the
 * full-screen player style select.
 */
export const VISUALIZER_MODES = [
  "None",
  "Spectrum",
  "Mirror",
  "Waveform",
] as const;

export type VisualizerMode = (typeof VISUALIZER_MODES)[number];

/** Older preferences may contain a retired visualizer. */
export function normalizeVisualizerMode(value: unknown): VisualizerMode {
  return VISUALIZER_MODES.find((mode) => mode === value) ?? "Spectrum";
}

export const VISUALIZER_OPTIONS = VISUALIZER_MODES.map((mode) => ({
  value: mode,
  label: mode,
}));

/** Selectable visualizer refresh rates. "auto" matches the monitor. */
export const VISUALIZER_FPS = [15, 30, 60, 75, 90, 120, 144, 200, 240, 360] as const;
