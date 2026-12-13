export type TrackSource = "local" | "online" | "download";

export type CatalogLyrics = {
  language?: string;
  translationLanguage?: string;
  lines?: { startMs: number; text: string; transliteration?: string; translation?: string }[];
  unsyncedText?: string;
  unsyncedTranslation?: string;
};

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
  /** Published lyrics returned by the online catalog, including translations. */
  catalogLyrics?: CatalogLyrics | null;
  genre?: string;
  mood?: string;
  /** Seconds into the track where the listener last left it. */
  position?: number;
  /** Where this recording comes from. Undefined means a local/demo track. */
  source?: TrackSource;
  /** Resolved from the persisted snapshot: the recording itself is no
   *  longer in the indexed library (its folder was removed). */
  fileMissing?: boolean;
  /** Website catalog identifier (Mongo ObjectId) for online/downloaded tracks. */
  onlineId?: string;
  /** Website catalog slug for online/downloaded tracks. */
  slug?: string;
  artistSlug?: string;
  artistId?: string;
  albumSlug?: string | null;
  albumId?: string | null;
  /** Absolute artwork URL (online catalog) or embedded-art data URL (local files). */
  artworkUrl?: string | null;
  language?: string;
  transliteration?: string;
  recordingType?: string;
  instrumentation?: string | null;
  moods?: string[];
  offlineAllowed?: boolean;
  downloadAllowed?: boolean;
  releaseDate?: string | null;
};

/** Minimal metadata kept for tracks no longer in the indexed library, so
 *  favorites, recents, playlists and Insights survive a folder removal and
 *  light back up when the folder is re-added. Deliberately lean: no lyrics. */
export type TrackSnapshot = {
  id: string;
  title: string;
  reciter: string;
  album: string;
  duration: number;
  palette: string;
  mark: string;
  source?: TrackSource;
  path?: string;
  onlineId?: string;
  slug?: string;
  artworkUrl?: string | null;
  year?: number;
};

export type DownloadedTrack = {
  slug: string;
  onlineId: string;
  title: string;
  reciter: string;
  album: string;
  duration: number;
  filename: string;
  path: string;
  sizeBytes: number;
  at: number;
};

export type UiLanguage = "en" | "ur" | "ar";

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
export type SurfaceMaterial = "soft" | "glass" | "acrylic" | "frost" | "clay" | "paper" | "prismatic" | "slate" | "walnut";
export type AppearanceMode = "system" | "light" | "dark";
export type PowerMode = "power-saver" | "balanced" | "performance";
export type VisualizerQuality = "efficient" | "balanced" | "high";
export type VisualizerFps = "auto" | 15 | 30 | 60 | 75 | 90 | 120 | 144 | 200 | 240 | 360;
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
  | "queue"
  | "folders"
  | "stats"
  | "settings"
  | "online"
  | "quran"
  | "worship"
  | "downloads"
  | "account";
export type QueueSnapshot = { name: string; ids: string[]; at: number };

/** A personal reminder kept on this device (and synced to the account when signed in). */
export type LocalReminder = {
  id: string;
  title: string;
  kind: string;
  time: string;
  /** JS weekday numbers (0=Sun..6=Sat); empty means every day. */
  days: number[];
  note: string;
  enabled: boolean;
  /** Server reminder id when synced to the signed-in account. */
  serverId?: string;
};

export type KhatamPlan = {
  days: number;
  startDate: string;
  done: number[];
  createdAt: number;
};
