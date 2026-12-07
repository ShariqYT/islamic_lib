/**
 * Imported audio files — "add your own" for the RN player.
 * Android has no OS drag & drop for files; the system file picker
 * (Storage Access Framework) is the equivalent. Picked files are copied
 * into app-private storage so they survive cache purges, and registered
 * in AsyncStorage so they appear in the library across restarts.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { parseFileName } from './theme';
import type { PlayerTrack } from './player/PlayerContext';

const KEY = 'il.imported.v1';
const DIR = (FileSystem.documentDirectory ?? '') + 'imported/';

export interface ImportedEntry {
  id: string;
  uri: string;
  title: string;
  artist: string;
  size: number;
  addedAt: number;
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
    alive.push(entry);
    tracks.push({
      id: entry.id,
      title: entry.title,
      artist: entry.artist,
      durationMs: 0,
      source: { type: 'local', uri: entry.uri },
      seed: entry.id,
    });
  }
  if (alive.length !== entries.length) writeStore(alive).catch(() => {});
  return tracks;
}

function sanitizeFileName(name: string): string {
  const cleaned = name.replace(/[^\w.\- ]+/g, '_').trim();
  return cleaned.length > 0 ? cleaned.slice(-120) : 'audio';
}

/**
 * Open the system picker, copy the chosen audio files into app storage,
 * and return the tracks they produced. Returns null when cancelled.
 */
export async function importAudioFiles(): Promise<{ tracks: PlayerTrack[]; added: number } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'audio/*',
    multiple: true,
    copyToCacheDirectory: false,
  });
  if (result.canceled || !result.assets?.length) return null;

  await FileSystem.makeDirectoryAsync(DIR, { intermediates: true }).catch(() => {});

  const entries = await readStore();
  const added: ImportedEntry[] = [];

  for (const asset of result.assets) {
    const base = sanitizeFileName(asset.name ?? `audio-${Date.now()}`);
    const dest = `${DIR}${Date.now()}-${Math.floor(Math.random() * 1e6)}-${base}`;
    try {
      await FileSystem.copyAsync({ from: asset.uri, to: dest });
    } catch {
      // Some content providers can't be copied — skip this file.
      continue;
    }
    const { artist, title } = parseFileName(asset.name ?? 'Audio');
    added.push({
      id: `imp-${dest.split('/').pop()}`,
      uri: dest,
      title,
      artist,
      size: asset.size ?? 0,
      addedAt: Date.now(),
    });
  }

  if (added.length === 0) return { tracks: [], added: 0 };
  const next = [...entries, ...added];
  await writeStore(next);
  const tracks = await loadImportedTracks();
  return { tracks, added: added.length };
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
