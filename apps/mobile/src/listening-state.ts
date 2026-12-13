const QUEUE_KEY = 'islamiclib-mobile-queue-v1';
const RECENT_KEY = 'islamiclib-mobile-local-recent-v1';
const QUEUE_SNAPSHOTS_KEY = 'islamiclib-mobile-queue-snapshots-v1';
const MAX_QUEUE = 1000;
const MAX_RECENT = 100;
const MAX_QUEUE_SNAPSHOTS = 30;
export type QueueEntry = { id: string; kind: 'local' | 'catalog' | 'quran' | 'download' | 'quran-download'; title: string; artist: string; artworkUrl?: string | null; slug?: string; catalogId?: string; surah?: number; verse?: number; reciter?: string };
export type QueueSnapshot = { name: string; items: QueueEntry[]; at: number };
function readIds(key: string, maximum: number): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 100).slice(0, maximum) : [];
  } catch { return []; }
}
function writeIds(key: string, ids: string[]): boolean {
  try { localStorage.setItem(key, JSON.stringify(ids)); return true; } catch { return false; }
}
function isQueueEntry(item: unknown): item is QueueEntry {
  if (!item || typeof item !== 'object') return false;
  const value = item as Partial<QueueEntry>;
  return typeof value.id === 'string' && value.id.length > 0 && value.id.length <= 400 &&
    ['local', 'catalog', 'quran', 'download', 'quran-download'].includes(value.kind ?? '') &&
    typeof value.title === 'string' && value.title.length <= 300 && typeof value.artist === 'string' && value.artist.length <= 300 &&
    (value.artworkUrl === undefined || value.artworkUrl === null || (typeof value.artworkUrl === 'string' && value.artworkUrl.length <= 2048)) &&
    (value.slug === undefined || (typeof value.slug === 'string' && value.slug.length <= 300)) &&
    (value.catalogId === undefined || (typeof value.catalogId === 'string' && value.catalogId.length <= 100)) &&
    (value.surah === undefined || Number.isInteger(value.surah) && value.surah >= 1 && value.surah <= 114) &&
    (value.verse === undefined || Number.isInteger(value.verse) && value.verse >= 1 && value.verse <= 286) &&
    (value.reciter === undefined || typeof value.reciter === 'string' && value.reciter.length <= 100);
}
export function readQueue(): QueueEntry[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item): QueueEntry | null => typeof item === 'string' && item.length > 0 && item.length <= 100 ? { id: item, kind: 'local', title: item, artist: 'On this device' } : isQueueEntry(item) ? item : null).filter((item): item is QueueEntry => item !== null).slice(0, MAX_QUEUE);
  } catch { return []; }
}
export function saveQueue(items: (QueueEntry | string)[]) {
  const normalized = items.map((item) => typeof item === 'string' ? { id: item, kind: 'local' as const, title: item, artist: 'On this device' } : item).filter(isQueueEntry);
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(normalized.slice(0, MAX_QUEUE))); return true; } catch { return false; }
}
export function readQueueSnapshots(): QueueSnapshot[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(QUEUE_SNAPSHOTS_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item): QueueSnapshot | null => {
      if (!item || typeof item !== 'object' || typeof item.name !== 'string' || !item.name.trim() || item.name.length > 80 || !Number.isSafeInteger(item.at) || item.at <= 0) return null;
      const items = Array.isArray(item.items) ? item.items.filter(isQueueEntry) : Array.isArray(item.ids) ? item.ids.filter((id: unknown): id is string => typeof id === 'string' && id.length > 0 && id.length <= 100).map((id: string) => ({ id, kind: 'local' as const, title: id, artist: 'On this device' })) : [];
      return items.length && items.length <= MAX_QUEUE ? { name: item.name, items, at: item.at } : null;
    }).filter((item): item is QueueSnapshot => item !== null).slice(0, MAX_QUEUE_SNAPSHOTS);
  } catch { return []; }
}
export function saveQueueSnapshot(name: string, items: (QueueEntry | string)[]): boolean {
  const label = name.trim().slice(0, 80);
  if (!label || items.length === 0) return false;
  const normalized = items.map((item) => typeof item === 'string' ? { id: item, kind: 'local' as const, title: item, artist: 'On this device' } : item).filter(isQueueEntry);
  if (!normalized.length) return false;
  const snapshots = readQueueSnapshots();
  const at = Math.max(Date.now(), (snapshots[0]?.at ?? 0) + 1);
  try { localStorage.setItem(QUEUE_SNAPSHOTS_KEY, JSON.stringify([{ name: label, items: normalized.slice(0, MAX_QUEUE), at }, ...snapshots].slice(0, MAX_QUEUE_SNAPSHOTS))); return true; }
  catch { return false; }
}
export function deleteQueueSnapshot(at: number): boolean {
  try { localStorage.setItem(QUEUE_SNAPSHOTS_KEY, JSON.stringify(readQueueSnapshots().filter((snapshot) => snapshot.at !== at))); return true; }
  catch { return false; }
}
export function readRecent() { return [...new Set(readIds(RECENT_KEY, MAX_RECENT))]; }
export function addRecent(ids: string[], id: string): string[] { return [id, ...ids.filter((item) => item !== id)].slice(0, MAX_RECENT); }
export function saveRecent(ids: string[]) { return writeIds(RECENT_KEY, ids.slice(0, MAX_RECENT)); }
