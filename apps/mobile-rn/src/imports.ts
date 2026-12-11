/**
 * Imported audio — "add your own" for the RN player.
 * Android has no OS drag & drop for files; the system file picker and the
 * SAF folder-tree picker are the equivalents. Picked items are copied into
 * app-private storage so they survive cache purges, and registered in
 * AsyncStorage so they appear in the library across restarts.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DeviceEventEmitter } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library/legacy';
import { createAudioPlayer } from 'expo-audio';
import { parseFileName } from './theme';
import { sameAudioSource } from './openedAudioIdentity';
import type { PlayerTrack } from './player/PlayerContext';

const KEY = 'il.imported.v1';
const DIR = (FileSystem.documentDirectory ?? '') + 'imported/';

const AUDIO_EXTS = new Set([
  'mp3', 'm4a', 'aac', 'ogg', 'opus', 'wav', 'flac', 'wma', 'amr', '3gp', 'aiff', 'aif', 'ape', 'mid', 'midi',
]);

export interface ImportedEntry {
  id: string;
  uri: string;
  title: string;
  artist: string;
  size: number;
  addedAt: number;
  durationMs?: number;
  sourceUri?: string;
  md5?: string;
}

async function readStore(): Promise<ImportedEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as ImportedEntry[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeStore(entries: ImportedEntry[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(entries));
}

// Probe local files without starting playback. Providers may not expose a duration;
// keep the unknown value rather than blocking the library indefinitely.
async function audioDuration(uri: string): Promise<number> {
  try {
    const player = createAudioPlayer({ uri });
    return await new Promise<number>((resolve) => {
      let finished = false;
      const finish = (seconds: number) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        listener.remove();
        player.remove();
        resolve(Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds * 1000) : 0);
      };
      const listener = player.addListener('playbackStatusUpdate', status => {
        if (status.isLoaded) finish(status.duration);
      });
      const timer = setTimeout(() => finish(player.duration), 2500);
    });
  } catch { return 0; }
}

/** Imported files as PlayerTrack[] — tolerant of deleted files. */
export async function loadImportedTracks(): Promise<PlayerTrack[]> {
  const entries = await readStore();
  const alive: ImportedEntry[] = [];
  const tracks: PlayerTrack[] = [];
  for (const entry of entries) {
    try {
      const info = await FileSystem.getInfoAsync(entry.uri);
      if (!info.exists) continue;
    } catch {
      // can't verify — keep it and let playback surface the error
    }
    if (!entry.durationMs) entry.durationMs = await audioDuration(entry.uri);
    alive.push(entry);
    tracks.push({
      id: entry.id,
      title: entry.title,
      artist: entry.artist,
      durationMs: entry.durationMs ?? 0,
      source: { type: 'local', uri: entry.uri },
      seed: entry.id,
    });
  }
  return tracks;
}

function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[^\w.\- ]+/g, '_').trim();
  return cleaned.length > 0 ? cleaned.slice(-120) : 'audio';
}

function fileNameFromUri(uri: string): string {
  const decoded = decodeURIComponent(uri);
  const base = decoded.split('/').pop() ?? 'audio';
  // SAF document ids look like "primary:Music/file.mp3" — keep just the tail.
  const tail = base.split(':').pop() ?? base;
  return tail.includes('/') ? (tail.split('/').pop() ?? tail) : tail;
}

const hasAudioExtension = (uri: string): boolean => {
  const decoded = decodeURIComponent(uri).split(/[?#]/)[0];
  const match = decoded.match(/\.([a-z0-9]+)$/i);
  return !!match && AUDIO_EXTS.has(match[1].toLowerCase());
};

interface PickedSource {
  uri: string;
  name: string;
  size?: number;
}

/** Copy picked sources into app storage and register them. */
async function ingest(sources: PickedSource[]): Promise<{ tracks: PlayerTrack[]; added: number }> {
  await FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});

  const entries = await readStore();
  const added: ImportedEntry[] = [];

  for (const src of sources) {
    const existing = [...entries, ...added].find(entry => entry.sourceUri === src.uri || entry.uri === src.uri);
    if (existing) continue;
    const safeName = sanitizeFileName(src.name);
    const dest = `${DIR}${Date.now()}-${Math.floor(Math.random() * 1e6)}-${safeName}`;
    try {
      await FileSystem.copyAsync({ from: src.uri, to: dest });
    } catch {
      // Some content providers can't be copied — skip this file.
      continue;
    }
    const info = await FileSystem.getInfoAsync(dest, { md5: true });
    const md5 = info.exists ? info.md5 : undefined;
    let duplicate = false;
    if (md5) {
      for (const entry of [...entries, ...added]) {
        if (!entry.md5) {
          const old = await FileSystem.getInfoAsync(entry.uri, { md5: true }).catch(() => null);
          if (old?.exists) entry.md5 = old.md5;
        }
        if (entry.md5 === md5) { entry.sourceUri = src.uri; duplicate = true; break; }
      }
    }
    if (duplicate) { await FileSystem.deleteAsync(dest, { idempotent: true }); continue; }
    const { artist, title } = parseFileName(src.name);
    added.push({
      id: `imp-${dest.split('/').pop()}`,
      uri: dest,
      title,
      artist,
      size: src.size ?? 0,
      addedAt: Date.now(),
      sourceUri: src.uri,
      md5,
      durationMs: await audioDuration(dest),
    });
  }

  if (added.length === 0) { await writeStore(entries); return { tracks: await loadImportedTracks(), added: 0 }; }
  const next = [...entries, ...added];
  await writeStore(next);
  DeviceEventEmitter.emit('islamiclib-imports-changed');
  const tracks = await loadImportedTracks();
  return { tracks, added: added.length };
}

/** Import an Android ACTION_VIEW content/file URI while its temporary grant is valid. */
export async function importOpenedAudio(uri: string): Promise<PlayerTrack | null> {
  if (!/^(content|file):\/\//i.test(uri)) return null;
  try {
    const permission = await MediaLibrary.getPermissionsAsync();
    if (permission.status === 'granted') {
      const page = await MediaLibrary.getAssetsAsync({ mediaType: MediaLibrary.MediaType.audio, first: 500 });
      for (const asset of page.assets) {
        const directMatch = sameAudioSource(uri, asset.uri, asset.uri, asset.id);
        const needsPath = !directMatch && (/^file:/i.test(uri) || uri.includes('externalstorage.documents'));
        const info = (directMatch || needsPath) ? await MediaLibrary.getAssetInfoAsync(asset.id).catch(() => null) : null;
        const localUri = info?.localUri ?? info?.uri ?? asset.uri;
        if (directMatch || (needsPath && sameAudioSource(uri, asset.uri, localUri, asset.id))) {
          const { artist, title } = parseFileName(asset.filename ?? asset.id);
          return { id: asset.id, title, artist, durationMs: Math.round((asset.duration ?? 0) * 1000), source: { type: 'local', uri: localUri }, seed: `${asset.id}|${title}` };
        }
      }
    }
  } catch { /* Fall back to importing while the URI grant is valid. */ }
  let name = 'Opened audio';
  try { name = fileNameFromUri(uri) || name; } catch { /* opaque provider URI */ }
  const result = await ingest([{ uri, name }]);
  if (result.added) return result.tracks[result.tracks.length - 1] ?? null;
  const entries = await readStore();
  const matched = entries.find(entry => entry.sourceUri === uri || entry.uri === uri);
  return result.tracks.find(track => track.id === matched?.id) ?? null;
}

/**
 * Open the system file picker (Storage Access Framework on Android) and
 * import the chosen audio files. Returns null when cancelled.
 */
export async function importAudioFiles(): Promise<{ tracks: PlayerTrack[]; added: number } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'audio/*',
    multiple: true,
    copyToCacheDirectory: false,
  });
  if (result.canceled || !result.assets?.length) return null;

  return ingest(
    result.assets.map((asset) => ({
      uri: asset.uri,
      name: asset.name ?? `audio-${Date.now()}`,
      size: asset.size ?? 0,
    })),
  );
}

const MAX_FOLDER_FILES = 500;
const MAX_DEPTH = 6;

async function collectAudioUris(rootUri: string): Promise<{ files: string[]; skipped: number }> {
  const files: string[] = [];
  let skipped = 0;

  const walk = async (dirUri: string, depth: number): Promise<void> => {
    if (depth > MAX_DEPTH || files.length >= MAX_FOLDER_FILES) return;
    let entries: string[] = [];
    try {
      entries = await FileSystem.StorageAccessFramework.readDirectoryAsync(dirUri);
    } catch {
      // not a readable directory (or not a directory at all) — stop descending here
      return;
    }
    for (const entry of entries) {
      if (files.length >= MAX_FOLDER_FILES) return;
      if (hasAudioExtension(entry)) {
        files.push(entry);
        continue;
      }
      const decoded = decodeURIComponent(entry).split(/[?#]/)[0];
      if (!/\.[a-z0-9]{1,5}$/i.test(decoded)) {
        // no extension — treat as a potential sub-directory and descend
        await walk(entry, depth + 1);
      } else {
        skipped += 1;
      }
    }
  };

  await walk(rootUri, 0);
  return { files, skipped };
}

/**
 * Open the SAF folder-tree picker and import every audio file found inside
 * the chosen folder (recursively, depth/file-count capped). Returns null
 * when cancelled.
 */
export async function importAudioFolder(): Promise<{
  tracks: PlayerTrack[];
  added: number;
  skipped: number;
  found: number;
} | null> {
  const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!permission.granted || !permission.directoryUri) return null;

  const { files, skipped } = await collectAudioUris(permission.directoryUri);
  if (files.length === 0) return { tracks: await loadImportedTracks(), added: 0, skipped, found: 0 };

  const result = await ingest(
    files.map((uri) => ({ uri, name: fileNameFromUri(uri) })),
  );
  return { ...result, skipped, found: files.length };
}

/** Delete every imported file and clear the registry. */
export async function clearImported(): Promise<void> {
  const entries = await readStore();
  await Promise.all(
    entries.map((e) => FileSystem.deleteAsync(e.uri, { idempotent: true }).catch(() => {})),
  );
  await writeStore([]);
}

export async function importedCount(): Promise<number> {
  return (await readStore()).length;
}
