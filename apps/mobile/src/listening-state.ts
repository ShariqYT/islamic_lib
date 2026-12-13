const QUEUE_KEY = 'islamiclib-mobile-queue-v1';
const RECENT_KEY = 'islamiclib-mobile-local-recent-v1';
const MAX_QUEUE = 1000;
const MAX_RECENT = 100;
function readIds(key: string, maximum: number): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 100).slice(0, maximum) : [];
  } catch { return []; }
}
function writeIds(key: string, ids: string[]): boolean {
  try { localStorage.setItem(key, JSON.stringify(ids)); return true; } catch { return false; }
}
export function readQueue() { return readIds(QUEUE_KEY, MAX_QUEUE); }
export function saveQueue(ids: string[]) { return writeIds(QUEUE_KEY, ids.slice(0, MAX_QUEUE)); }
export function readRecent() { return [...new Set(readIds(RECENT_KEY, MAX_RECENT))]; }
export function addRecent(ids: string[], id: string): string[] { return [id, ...ids.filter((item) => item !== id)].slice(0, MAX_RECENT); }
export function saveRecent(ids: string[]) { return writeIds(RECENT_KEY, ids.slice(0, MAX_RECENT)); }
