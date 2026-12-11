export const EQ_BANDS = ["60 Hz", "250 Hz", "1 kHz", "4 kHz", "12 kHz"] as const;
// Match the desktop player's filter centers and preset curves.
export const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000] as const;
export const EQ_PRESETS = [
  { name: "Flat", bands: [0, 0, 0, 0, 0] },
  { name: "Nasheed", bands: [-2, -1, 2, 2, -1] },
  { name: "Duff", bands: [2, 1, 0, -1, -2] },
  { name: "Vocal", bands: [-2, 0, 3, 3, 1] },
  { name: "Warm", bands: [3, 2, 0, -1, -2] },
  { name: "Bass", bands: [5, 3, 0, -1, -1] },
  { name: "Presence", bands: [-1, -1, 1, 3, 2] },
  { name: "Soft", bands: [1, 1, -1, -1, -2] },
] as const;
export function clampEqGain(value: number) { return Number.isFinite(value) ? Math.max(-12, Math.min(12, Math.round(value))) : 0; }
