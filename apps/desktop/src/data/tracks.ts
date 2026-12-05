import type { Track } from '../types';

// All titles/artists below are fictional demonstration content, not an authentic catalogue.
export const tracks: Track[] = [
  { id: 't1', title: 'The Quiet Between', reciter: 'Sample Reciter One', album: 'Still Waters · Demo', duration: 248, palette: 'sand', mark: 'س', progress: 0.62, year: 2025, plays: 38 },
  { id: 't2', title: 'A Light Kept Near', reciter: 'Sample Reciter Two', album: 'After Dawn · Demo', duration: 221, palette: 'indigo', mark: 'ن', progress: 0.18, year: 2025, plays: 29 },
  { id: 't3', title: 'Where the Heart Returns', reciter: 'Sample Reciter Three', album: 'The Returning · Demo', duration: 302, palette: 'olive', mark: 'ق', year: 2024, plays: 26 },
  { id: 't4', title: 'Mercy in the Morning', reciter: 'Sample Reciter One', album: 'Still Waters · Demo', duration: 194, palette: 'rose', mark: 'ر', year: 2024, plays: 22 },
  { id: 't5', title: 'The Open Road', reciter: 'Sample Reciter Four', album: 'Farther In · Demo', duration: 276, palette: 'blue', mark: 'ط', year: 2025, plays: 19 },
  { id: 't6', title: 'Names We Remember', reciter: 'Sample Reciter Two', album: 'After Dawn · Demo', duration: 236, palette: 'amber', mark: 'ذ', year: 2023, plays: 16 },
  { id: 't7', title: 'A Place of Peace', reciter: 'Sample Reciter Three', album: 'The Returning · Demo', duration: 259, palette: 'plum', mark: 'م', year: 2023, plays: 13 },
  { id: 't8', title: 'Before the World Wakes', reciter: 'Sample Reciter Four', album: 'Farther In · Demo', duration: 210, palette: 'teal', mark: 'ف', year: 2022, plays: 10 },
];
export const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
