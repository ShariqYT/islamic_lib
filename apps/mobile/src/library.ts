/** Private app storage for copies explicitly selected by the user. */
export type LocalRecording = { id: string; name: string; size: number; type: string; addedAt: number; favorite: boolean; blob: Blob };
const DB_NAME = 'islamiclib-mobile-library';
const STORE = 'recordings';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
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
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = tx.onerror = () => { const error = tx.error; db.close(); reject(error ?? new Error('Unable to remove recording')); };
  });
}
