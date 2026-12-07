/**
 * Single source of truth for the canvas visualizer modes.
 * Used by the Settings picker, the Zen mode cycle button and the
 * full-screen player style select.
 */
export const VISUALIZER_MODES = [
  "Spectrum",
  "Mirror",
  "Waveform",
  "Halo",
  "Nebula",
  "NCS",
] as const;

export type VisualizerMode = (typeof VISUALIZER_MODES)[number];

export const VISUALIZER_OPTIONS = VISUALIZER_MODES.map((mode) => ({
  value: mode,
  label: mode,
}));

/** Selectable visualizer refresh rates. "auto" matches the monitor. */
export const VISUALIZER_FPS = [15, 30, 60, 75, 90, 120, 144, 200, 240, 360] as const;
