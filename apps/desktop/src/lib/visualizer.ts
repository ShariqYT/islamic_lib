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
