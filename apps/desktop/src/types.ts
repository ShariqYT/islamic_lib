export type Track = {
  id: string;
  title: string;
  reciter: string;
  album: string;
  duration: number;
  palette: string;
  mark: string;
  progress?: number;
  year?: number;
  plays?: number;
  path?: string;
  lyrics?: string;
  genre?: string;
  mood?: string;
  /** Seconds into the track where the listener last left it. */
  position?: number;
};
export type ThemeId =
  | "watermelon"
  | "midnight"
  | "obsidian"
  | "aurora"
  | "dune"
  | "paper"
  | "rose"
  | "ocean"
  | "amethyst"
  | "forest"
  | "mist"
  | "ivory"
  | "rose-light"
  | "indigo"
  | "ember"
  | "mint";
export type SurfaceMaterial = "soft" | "glass" | "acrylic" | "frost" | "clay";
export type AppearanceMode = "system" | "light" | "dark";
export type VisualizerQuality = "efficient" | "balanced" | "high";
export type SleepTimer =
  | { kind: "off" }
  | { kind: "minutes"; value: number }
  | { kind: "track" };
export type Crossfade = { enabled: boolean; seconds: number };
export type RepeatMode = "off" | "all" | "one";
export type PageId =
  | "home"
  | "library"
  | "albums"
  | "reciters"
  | "playlists"
  | "favorites"
  | "recent"
  | "folders"
  | "stats"
  | "settings";
export type QueueSnapshot = { name: string; ids: string[]; at: number };
