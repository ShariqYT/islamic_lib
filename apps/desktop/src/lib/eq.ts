/** Shared equalizer definitions — used by the settings page and the Now Playing EQ panel. */
export const EQUALIZER_BANDS = ["60 Hz", "250 Hz", "1 kHz", "4 kHz", "12 kHz"] as const;
export const EQUALIZER_BAND_ICONS = ["Sub", "Bass", "Mid", "Presence", "Air"] as const;

export const EQUALIZER_PRESETS: { name: string; detail: string; bands: number[] }[] = [
  { name: "Flat", detail: "No tonal adjustment", bands: [0, 0, 0, 0, 0] },
  { name: "Nasheed", detail: "Presence for lead vocals with restrained lows", bands: [-2, -1, 2, 2, -1] },
  { name: "Duff", detail: "Gentle frame-drum weight without harsh highs", bands: [2, 1, 0, -1, -2] },
  { name: "Vocal", detail: "Forward midrange for spoken or sung voices", bands: [-2, 0, 3, 3, 1] },
  { name: "Warm", detail: "Fuller low end and softened top end", bands: [3, 2, 0, -1, -2] },
  { name: "Bass", detail: "More low-frequency impact", bands: [5, 3, 0, -1, -1] },
  { name: "Presence", detail: "Extra definition in upper mids", bands: [-1, -1, 1, 3, 2] },
  { name: "Soft", detail: "Smooth, relaxed treble", bands: [1, 1, -1, -1, -2] },
];
