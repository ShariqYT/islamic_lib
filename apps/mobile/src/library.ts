/** Private app storage for copies explicitly selected by the user. */
export type LocalRecording = { id: string; name: string; size: number; type: string; addedAt: number; favorite: boolean; blob: Blob };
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

export async function saveRecording(file: File): Promise<LocalRecording> {
  const record: LocalRecording = { id: crypto.randomUUID(), name: file.name, size: file.size, type: file.type, addedAt: Date.now(), favorite: false, blob: file };
  await write(record);
  return record;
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
