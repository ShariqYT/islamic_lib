/** Private app storage for copies explicitly selected by the user. */
export type LocalRecording = { id: string; name: string; size: number; type: string; addedAt: number; favorite: boolean; blob?: Blob; title?: string; artist?: string; album?: string; lyrics?: string; sourceUri?: string; nativePath?: string; artworkPath?: string; durationMs?: number; folderName?: string; deviceManaged?: boolean };
export type DeviceLibraryItem = { id: string; name: string; title: string; artist: string; album: string; size: number; duration: number; path: string; artworkPath?: string | null; lyrics: string; sourceUri: string; addedAt: number; folder: string };
const DB_NAME = 'islamiclib-mobile-library';
const STORE = 'recordings';
const PLAYLISTS = 'playlists';
const DOWNLOADS = 'downloads';
export type OfflineDownload = { id: string; path: string; filename: string; size: number; title: string; artist: string; addedAt: number; artworkUrl?: string | null };
export type LocalPlaylist = { id: string; name: string; trackIds: string[]; createdAt: number };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 3);
    request.onupgradeneeded = () => { const db = request.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' }); if (!db.objectStoreNames.contains(PLAYLISTS)) db.createObjectStore(PLAYLISTS, { keyPath: 'id' }); if (!db.objectStoreNames.contains(DOWNLOADS)) db.createObjectStore(DOWNLOADS, { keyPath: 'id' }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Unable to open library storage'));
    request.onblocked = () => reject(new Error('Library storage is blocked by another window'));
  });
}

function write(record: LocalRecording): Promise<void> {
  return openDb().then((db) => new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(record);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = tx.onerror = () => { const error = tx.error; db.close(); reject(error ?? new Error('Unable to save recording')); };
  }));
}

export async function listRecordings(): Promise<LocalRecording[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve((req.result as LocalRecording[]).sort((a, b) => b.addedAt - a.addedAt));
    req.onerror = () => reject(req.error ?? new Error('Unable to read library'));
    tx.oncomplete = () => db.close();
    tx.onabort = () => db.close();
  });
}

export async function saveRecording(file: File, lyrics = ''): Promise<LocalRecording> {
  let tags: Pick<LocalRecording, 'title' | 'artist' | 'album'> = {};
  let embeddedLyrics = '';
  try {
    const { parseBlob } = await import('music-metadata');
    const { common } = await parseBlob(file, { skipCovers: true, duration: false, maxMemoryAllocation: 8 * 1024 * 1024 });
    const clean = (value: unknown) => typeof value === 'string' ? value.trim().slice(0, 200) || undefined : undefined;
    tags = { title: clean(common.title), artist: clean(common.artist), album: clean(common.album) };
    const rawLyrics = (common as unknown as { lyrics?: unknown }).lyrics;
    embeddedLyrics = (Array.isArray(rawLyrics) ? rawLyrics.map((entry) => typeof entry === 'string' ? entry : entry && typeof entry === 'object' && 'text' in entry && typeof entry.text === 'string' ? entry.text : '').filter(Boolean).join('\n') : typeof rawLyrics === 'string' ? rawLyrics : '').slice(0, 1_000_000);
  } catch { /* Unsupported or malformed tags do not prevent importing audio. */ }
  const record: LocalRecording = { id: crypto.randomUUID(), name: file.name, size: file.size, type: file.type, addedAt: Date.now(), favorite: false, blob: file, lyrics: embeddedLyrics || lyrics, ...tags };
  await write(record);
  return record;
}

/** Merge a native SAF scan into the same persistent list without dropping user favorites. */
export async function syncDeviceRecordings(items: DeviceLibraryItem[]): Promise<LocalRecording[]> {
  const existing = await listRecordings();
  const oldDevice = new Map(existing.filter((item) => item.deviceManaged).map((item) => [item.id, item]));
  const next = items.map((item): LocalRecording => {
    const previous = oldDevice.get(item.id);
    return {
      ...previous, id: item.id, name: item.name, title: item.title || undefined, artist: item.artist || undefined,
      album: item.album || undefined, size: item.size, type: 'audio/*', addedAt: previous?.addedAt || item.addedAt || Date.now(),
      favorite: previous?.favorite ?? false, lyrics: item.lyrics || '', sourceUri: item.sourceUri,
      nativePath: item.path, artworkPath: item.artworkPath || undefined, durationMs: item.duration || 0, folderName: item.folder, deviceManaged: true,
    };
  });
  const found = new Set(next.map((item) => item.id));
  for (const stale of oldDevice.values()) if (!found.has(stale.id)) await removeRecording(stale.id);
  for (const item of next) await write(item);
  return [...existing.filter((item) => !item.deviceManaged), ...next].sort((a, b) => b.addedAt - a.addedAt);
}

export async function setRecordingFavorite(record: LocalRecording, favorite: boolean): Promise<LocalRecording> {
  const updated = { ...record, favorite };
  await write(updated);
  return updated;
}

export async function removeRecording(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE, PLAYLISTS], 'readwrite');
    tx.objectStore(STORE).delete(id);
    const playlists = tx.objectStore(PLAYLISTS);
    const cursor = playlists.openCursor();
    cursor.onsuccess = () => { const row = cursor.result; if (!row) return; const playlist = row.value as LocalPlaylist; if (playlist.trackIds.includes(id)) row.update({ ...playlist, trackIds: playlist.trackIds.filter((trackId) => trackId !== id) }); row.continue(); };
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = tx.onerror = () => { const error = tx.error; db.close(); reject(error ?? new Error('Unable to remove recording')); };
  });
}

export async function listPlaylists(): Promise<LocalPlaylist[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PLAYLISTS, 'readonly');
    const request = tx.objectStore(PLAYLISTS).getAll();
    request.onsuccess = () => resolve((request.result as LocalPlaylist[]).sort((a, b) => a.createdAt - b.createdAt));
    request.onerror = () => reject(request.error ?? new Error('Unable to read playlists'));
    tx.oncomplete = () => db.close();
    tx.onabort = () => db.close();
  });
}

export async function savePlaylist(playlist: LocalPlaylist): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PLAYLISTS, 'readwrite');
    tx.objectStore(PLAYLISTS).put(playlist);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = tx.onerror = () => { const error = tx.error; db.close(); reject(error ?? new Error('Unable to save playlist')); };
  });
}

export async function deletePlaylist(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PLAYLISTS, 'readwrite');
    tx.objectStore(PLAYLISTS).delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = tx.onerror = () => { const error = tx.error; db.close(); reject(error ?? new Error('Unable to delete playlist')); };
  });
}

export async function listDownloads(): Promise<OfflineDownload[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DOWNLOADS, 'readonly');
    const request = tx.objectStore(DOWNLOADS).getAll();
    request.onsuccess = () => resolve((request.result as OfflineDownload[]).sort((a, b) => b.addedAt - a.addedAt));
    request.onerror = () => reject(request.error ?? new Error('Unable to read downloads'));
    tx.oncomplete = () => db.close();
    tx.onabort = () => db.close();
  });
}
export async function saveDownload(download: OfflineDownload): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DOWNLOADS, 'readwrite');
    tx.objectStore(DOWNLOADS).put(download);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = tx.onerror = () => { const error = tx.error; db.close(); reject(error ?? new Error('Unable to save download')); };
  });
}
export async function removeDownloadRecord(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DOWNLOADS, 'readwrite');
    tx.objectStore(DOWNLOADS).delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = tx.onerror = () => { const error = tx.error; db.close(); reject(error ?? new Error('Unable to remove download')); };
  });
}
