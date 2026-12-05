import { invoke, isTauri } from "@tauri-apps/api/core";
import type { Track } from "../types";

/** Typed frontend boundary for existing Tauri commands and the tokenized local media server. */
export interface PlaybackService {
  readonly mode: "demo" | "native";
  play(track: Track): Promise<void>;
  pause(): Promise<void>;
}
export interface LibraryService {
  readonly available: boolean;
  defaultMusicFolder(): Promise<string | null>;
  pickFolder(): Promise<string | null>;
  scanFolder(path: string): Promise<Track[]>;
}
export const isNativeDesktop = isTauri();
let mediaBase: string | null = null;

export const nativeLibraryService: LibraryService = {
  available: isNativeDesktop,
  defaultMusicFolder: () => invoke<string | null>("default_music_folder"),
  pickFolder: () => invoke<string | null>("pick_folder"),
  async scanFolder(path) {
    const native = await invoke<NativeTrack[]>("scan_folder", { path });
    return native.map((item, index) => ({
      id: item.id,
      title: item.title || fileTitle(item.path),
      reciter: item.artist || "Unknown reciter",
      album: item.album || "Unknown album",
      duration: Math.max(0, Math.round(item.duration_secs || 0)),
      palette: [
        "sand",
        "indigo",
        "olive",
        "rose",
        "blue",
        "amber",
        "plum",
        "teal",
      ][index % 8]!,
      mark: (item.title || "ن").trim().slice(0, 1),
      path: item.path,
      lyrics: item.lyrics || "",
      year: 0,
      plays: 0,
    }));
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
  if (!track.path) throw new Error("This sample recording has no local file.");
  mediaBase ??= await invoke<string>("media_server_base");
  return `${mediaBase}&path=${encodeURIComponent(track.path)}`;
}

/** Browser preview is deliberately UI-only; native desktop uses a real HTML audio element. */
export const demoPlaybackService: PlaybackService = {
  mode: "demo",
  async play() {
    /* no audio output in browser preview */
  },
  async pause() {
    /* no audio output in browser preview */
  },
};
