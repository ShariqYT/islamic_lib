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
let mediaBasePromise: Promise<string> | null = null;
/** Loopback media-server base URL, memoized; failures are retryable. */
function getMediaBase(): Promise<string> {
  if (!mediaBasePromise) {
    mediaBasePromise = invoke<string>("media_server_base");
    mediaBasePromise.catch(() => {
      mediaBasePromise = null;
    });
  }
  return mediaBasePromise;
}
/** Turn an extracted-artwork file path into a loopback URL for <img>. */
function artworkUrlFor(base: string | null, artwork: string | null | undefined): string | null {
  if (!base || !artwork) return null;
  return `${base}&path=${encodeURIComponent(artwork)}`;
}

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

function nativeTrackToTrack(item: NativeTrack, index: number, mediaBase: string | null): Track {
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
    artworkUrl: artworkUrlFor(mediaBase, item.artwork),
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
    const [native, base] = await Promise.all([
      invoke<NativeTrack[]>("scan_folder", { path }),
      getMediaBase().catch(() => null as string | null),
    ]);
    return native.map((item, index) => nativeTrackToTrack(item, index, base));
  },
  async scanFiles(paths) {
    if (!paths.length) return [];
    const [native, base] = await Promise.all([
      invoke<NativeTrack[]>("scan_files", { paths }),
      getMediaBase().catch(() => null as string | null),
    ]);
    return native.map((item, index) => nativeTrackToTrack(item, index, base));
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
  if (!isNativeDesktop && track.path.startsWith("blob:")) return track.path;
  const base = await getMediaBase();
  return `${base}&path=${encodeURIComponent(track.path)}`;
}

/**
 * Turn a signed remote https URL into a loopback URL the local media server
 * proxies (with range support and CORS echo). The WebView then sees a
 * CORS-clean source, which is what allows the audio analyser, EQ and the
 * visualizer to react to online catalog audio. Returns null when the
 * loopback server is unavailable so callers can fall back to the raw URL.
 */
export async function loopbackRemoteMediaUrl(remoteUrl: string): Promise<string | null> {
  try {
    const base = await getMediaBase();
    return `${base}&url=${encodeURIComponent(remoteUrl)}`;
  } catch {
    return null;
  }
}
