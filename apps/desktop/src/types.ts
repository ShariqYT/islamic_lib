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
  | "rose-light";
export type SurfaceMaterial = "soft" | "glass" | "acrylic" | "frost" | "clay";
export type AppearanceMode = "system" | "light" | "dark";
export type VisualizerQuality = "efficient" | "balanced" | "high";
export type PageId =
  | "home"
  | "library"
  | "albums"
  | "reciters"
  | "playlists"
  | "favorites"
  | "recent"
  | "folders"
  | "settings";
