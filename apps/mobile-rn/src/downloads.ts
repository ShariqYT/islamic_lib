/**
 * Offline downloads — catalog recordings saved for airplane-mode listening.
 * Server-gated by the recorder's downloadAllowed permission (the same rule
 * the website's offline listening uses): the /download endpoint only issues
 * a signed URL when the track is public and the uploader opted in.
 * Downloaded files live in app-private storage and appear in the Library tab.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { getDownloadInfo, type OnlineTrack } from './api';
import type { PlayerTrack } from './player/PlayerContext';

const KEY = 'il.downloads.v1';

// Tiny pub/sub so other screens (e.g. the Library tab) can refresh when a
// download is added or removed without polling AsyncStorage.
const listeners = new Set<() => void>();
export function onDownloadsChanged(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function notifyDownloadsChanged() {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      /* listener errors must not break downloads */
    }
  });
}
const DIR = (FileSystem.documentDirectory ?? '') + 'downloads/';

export interface DownloadedEntry {
  /** Playback id — prefixed so it never collides with device asset ids. */
  id: string;
  onlineId: string;
  onlineSlug: string;
  uri: string;
  title: string;
  artist: string;
  durationMs: number;
  size: number;
  addedAt: number;
}

async function readStore(): Promise<DownloadedEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as DownloadedEntry[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Metadata for the offline library view (file size and save date). */
export async function getDownloadedEntries(): Promise<DownloadedEntry[]> {
  return readStore();
}

async function writeStore(entries: DownloadedEntry[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(entries));
}

/** Downloaded recordings as PlayerTrack[] — prunes entries whose file vanished. */
export async function loadDownloadedTracks(): Promise<PlayerTrack[]> {
  const entries = await readStore();
  const alive: DownloadedEntry[] = [];
  const tracks: PlayerTrack[] = [];
  for (const entry of entries) {
    try {
      const info = await FileSystem.getInfoAsync(entry.uri);
      if (!info.exists) continue;
    } catch {
      // can't verify — keep it and let playback surface the error
    }
    alive.push(entry);
    tracks.push({
      id: entry.id,
      title: entry.title,
      artist: entry.artist,
      durationMs: entry.durationMs,
      source: { type: 'local', uri: entry.uri },
      seed: `${entry.onlineId}|${entry.title}`,
      onlineId: entry.onlineId,
      onlineSlug: entry.onlineSlug,
    });
  }
  if (alive.length !== entries.length) writeStore(alive).catch(() => {});
  return tracks;
}

export async function downloadedIds(): Promise<Set<string>> {
  const entries = await readStore();
  return new Set(entries.map((entry) => entry.onlineId));
}

function extensionFromName(name: string, fallback = 'mp3'): string {
  const match = /\.([a-z0-9]{2,5})$/i.exec(name.trim());
  return match ? match[1].toLowerCase() : fallback;
}

/** Returns the entry, or null when the track is already downloaded. */
export async function downloadTrack(track: OnlineTrack): Promise<DownloadedEntry | 'exists'> {
  const entries = await readStore();
  const existing = entries.find((entry) => entry.onlineId === track.id);
  if (existing) return 'exists';
  const { url, filename } = await getDownloadInfo(track.slug);
  await FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});
  const ext = extensionFromName(filename);
  const dest = `${DIR}${track.id}.${ext}`;
  const result = await FileSystem.downloadAsync(url, dest);
  if (result.status < 200 || result.status > 299) {
    await FileSystem.deleteAsync(dest, { idempotent: true }).catch(() => {});
    throw new Error('The download failed. Please try again.');
  }
  const info = await FileSystem.getInfoAsync(dest).catch(() => null);
  const entry: DownloadedEntry = {
    id: `dl:${track.id}`,
    onlineId: track.id,
    onlineSlug: track.slug,
    uri: dest,
    title: track.title,
    artist: track.artist,
    durationMs: Math.round((track.durationSeconds ?? 0) * 1000),
    size: info?.exists && typeof (info as any).size === 'number' ? (info as any).size : 0,
    addedAt: Date.now(),
  };
  await writeStore([entry, ...entries]);
  notifyDownloadsChanged();
  return entry;
}

export async function removeDownload(onlineId: string): Promise<boolean> {
  const entries = await readStore();
  const target = entries.find((entry) => entry.onlineId === onlineId);
  if (!target) return false;
  await FileSystem.deleteAsync(target.uri, { idempotent: true }).catch(() => {});
  await writeStore(entries.filter((entry) => entry.onlineId !== onlineId));
  notifyDownloadsChanged();
  return true;
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
