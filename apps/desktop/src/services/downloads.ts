import type { DownloadedTrack, Track } from "../types";
import { usePlayer } from "../stores/player";
import {
  absoluteUrl,
  deleteDownloadedFile,
  downloadToDevice,
  getDownloadInfo,
  getOfflineMediaUrl,
  notify,
} from "./api";

/** Rebuilds the library Track for a previously downloaded recording. */
export function trackFromDownload(download: DownloadedTrack): Track {
  let hash = 0;
  for (const ch of download.slug) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const palettes = ["sand", "indigo", "olive", "rose", "blue", "amber", "plum", "teal"];
  return {
    id: download.onlineId,
    title: download.title,
    reciter: download.reciter,
    album: download.album,
    duration: download.duration,
    palette: palettes[hash % palettes.length]!,
    mark: download.title.trim().slice(0, 1) || "ن",
    source: "download",
    onlineId: download.onlineId,
    slug: download.slug,
    path: download.path,
    artworkUrl: absoluteUrl(`/api/catalog/tracks/${encodeURIComponent(download.slug)}/artwork`),
  };
}

function sanitizeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 180) || "recording.mp3";
}

/**
 * Downloads an online recording to the app's offline library, following the
 * website's rules: the signed download link when the uploader allowed
 * downloads, otherwise the offline-listening copy when that was permitted.
 * Both need a signed-in account (the website enforces this server-side).
 */
export async function downloadTrackToDevice(track: Track): Promise<DownloadedTrack | null> {
  const state = usePlayer.getState();
  if (!track.slug || !track.onlineId) {
    notify("Only online catalog recordings can be downloaded.");
    return null;
  }
  if (!state.signedInEmail) {
    notify("Sign in with your IslamicLib account to download recordings.");
    state.setPage("account");
    return null;
  }
  if (state.downloads[track.slug]) return state.downloads[track.slug]!;
  if (state.downloadingSlugs.includes(track.slug)) return null;
  state.setDownloading(track.slug, true);
  try {
    let url: string;
    let filename: string;
    if (track.downloadAllowed) {
      const info = await getDownloadInfo(track.slug);
      url = info.url;
      filename = info.filename;
    } else if (track.offlineAllowed) {
      const media = await getOfflineMediaUrl(track.slug);
      url = media.audioUrl;
      filename = `${track.title} - ${track.reciter}.mp3`;
    } else {
      notify("This recording is not available for offline listening.");
      return null;
    }
    const saved = await downloadToDevice(url, sanitizeFilename(`${track.slug}--${filename}`));
    const download: DownloadedTrack = {
      slug: track.slug,
      onlineId: track.onlineId,
      title: track.title,
      reciter: track.reciter,
      album: track.album,
      duration: track.duration,
      filename: saved.filename,
      path: saved.path,
      sizeBytes: saved.sizeBytes,
      at: Date.now(),
    };
    state.setDownloaded(download);
    state.addOnlineTracks([{ ...track, source: "download", path: saved.path }]);
    notify(`Downloaded “${track.title}” for offline listening.`);
    return download;
  } catch (error) {
    notify(error instanceof Error ? error.message : typeof error === "string" ? error : "Download failed.");
    return null;
  } finally {
    usePlayer.getState().setDownloading(track.slug, false);
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 || unit === 0 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

/** Deletes the on-disk file and forgets the download in the store. */
export async function removeDownload(slug: string): Promise<void> {
  const state = usePlayer.getState();
  const existing = state.downloads[slug];
  if (existing) {
    try {
      await deleteDownloadedFile(existing.path);
    } catch {
      /* forget it locally even if the file is already gone */
    }
  }
  state.removeDownload(slug);
  if (existing) {
    const trackId = existing.onlineId;
    usePlayer.setState((s) => ({
      tracks: s.tracks.filter((t) => t.id !== trackId),
      queue: s.queue.filter((id) => id !== trackId),
      favorites: s.favorites.filter((id) => id !== trackId),
    }));
  }
}
