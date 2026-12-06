import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Track } from "../types";

/** Typed frontend boundary for existing Tauri commands and the tokenized local media server. */
export interface LibraryService {
  readonly available: boolean;
  defaultMusicFolder(): Promise<string | null>;
  pickFolder(): Promise<string | null>;
  scanFolder(path: string): Promise<Track[]>;
  scanFiles(paths: string[]): Promise<Track[]>;
}
export const isNativeDesktop = isTauri();
let mediaBase: string | null = null;

const PALETTES = [
  "sand",
  "indigo",
  "olive",
  "rose",
  "blue",
  "amber",
  "plum",
  "teal",
] as const;

function nativeTrackToTrack(item: NativeTrack, index: number): Track {
  return {
    id: item.id,
    title: item.title || fileTitle(item.path),
    reciter: item.artist || "Unknown reciter",
    album: item.album || "Unknown album",
    duration: Math.max(0, Math.round(item.duration_secs || 0)),
    palette: PALETTES[index % PALETTES.length]!,
    mark: (item.title || "ن").trim().slice(0, 1),
    path: item.path,
    lyrics: item.lyrics || "",
    artworkUrl: item.artwork || null,
    genre: item.genre || undefined,
    year: item.year && item.year > 0 ? item.year : undefined,
    source: "local",
  };
}

export const nativeLibraryService: LibraryService = {
  available: isNativeDesktop,
  defaultMusicFolder: () => invoke<string | null>("default_music_folder"),
  pickFolder: () => invoke<string | null>("pick_folder"),
  async scanFolder(path) {
    const native = await invoke<NativeTrack[]>("scan_folder", { path });
    return native.map(nativeTrackToTrack);
  },
  async scanFiles(paths) {
    if (!paths.length) return [];
    const native = await invoke<NativeTrack[]>("scan_files", { paths });
    return native.map(nativeTrackToTrack);
  },
};

type NativeTrack = {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration_secs: number;
  path: string;
  lyrics: string;
  artwork?: string | null;
  genre?: string;
  year?: number;
};
function fileTitle(path: string) {
  return (
    path
      .split(/[\\/]/)
      .pop()
      ?.replace(/\.[^.]+$/, "") || "Untitled recording"
  );
}
export async function nativeMediaUrl(track: Track): Promise<string> {
  if (!track.path) throw new Error("This recording has no local file.");
  mediaBase ??= await invoke<string>("media_server_base");
  return `${mediaBase}&path=${encodeURIComponent(track.path)}`;
}
