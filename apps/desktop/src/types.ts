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
export type ThemeId = "midnight" | "obsidian" | "aurora" | "dune" | "paper";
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
