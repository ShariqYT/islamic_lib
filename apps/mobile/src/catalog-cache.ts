type CacheEntry = {
  body: string;
  expiresAt: number;
  staleUntil: number;
  lastAccessed: number;
  persistent: boolean;
};

type CacheOptions = {
  ttlMs: number;
  staleMs?: number;
  persist?: boolean;
  forceRefresh?: boolean;
};

const STORAGE_KEY = 'islamiclib.mobile.catalog-cache.v1';
const MAX_MEMORY_ENTRIES = 64;
const MAX_DISK_ENTRIES = 32;
const MAX_ENTRY_CHARS = 200_000;
const MAX_DISK_CHARS = 1_200_000;
const memoryCache = new Map<string, CacheEntry>();
const activeRequests = new Map<string, Promise<string>>();
let diskLoaded = false;

function loadDiskCache() {
  if (diskLoaded) return;
  diskLoaded = true;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored || stored.length > MAX_DISK_CHARS) return;
    const parsed = JSON.parse(stored) as { version?: number; entries?: Record<string, CacheEntry> };
    if (parsed.version !== 1 || !parsed.entries || typeof parsed.entries !== 'object') return;
    const now = Date.now();
    for (const [key, entry] of Object.entries(parsed.entries)) {
      if (!key.startsWith('catalog:') || typeof entry?.body !== 'string' || entry.body.length > MAX_ENTRY_CHARS) continue;
      if (!Number.isFinite(entry.expiresAt) || !Number.isFinite(entry.staleUntil) || entry.staleUntil <= now) continue;
      memoryCache.set(key, { ...entry, lastAccessed: now, persistent: true });
    }
    trimMemoryCache();
  } catch { /* Catalog caching is optional when local storage is unavailable. */ }
}

function trimMemoryCache() {
  if (memoryCache.size <= MAX_MEMORY_ENTRIES) return;
  const oldest = [...memoryCache.entries()].sort((left, right) => left[1].lastAccessed - right[1].lastAccessed);
  for (const [key] of oldest.slice(0, memoryCache.size - MAX_MEMORY_ENTRIES)) memoryCache.delete(key);
}

function persistCache() {
  try {
    const entries = [...memoryCache.entries()]
      .filter(([, entry]) => entry.persistent)
      .sort((left, right) => right[1].lastAccessed - left[1].lastAccessed)
      .slice(0, MAX_DISK_ENTRIES);
    const serializable = Object.fromEntries(entries);
    let stored = JSON.stringify({ version: 1, entries: serializable });
    while (stored.length > MAX_DISK_CHARS && entries.length) {
      const removed = entries.pop();
      if (removed) delete serializable[removed[0]];
      stored = JSON.stringify({ version: 1, entries: serializable });
    }
    localStorage.setItem(STORAGE_KEY, stored);
  } catch { /* Full or unavailable storage must not interrupt playback. */ }
}

function getEntry(key: string): { entry: CacheEntry; fresh: boolean } | null {
  loadDiskCache();
  const entry = memoryCache.get(key);
  if (!entry) return null;
  const now = Date.now();
  if (entry.staleUntil <= now) {
    memoryCache.delete(key);
    return null;
  }
  entry.lastAccessed = now;
  memoryCache.delete(key);
  memoryCache.set(key, entry);
  return { entry, fresh: entry.expiresAt > now };
}

function saveEntry(key: string, body: string, options: CacheOptions) {
  const now = Date.now();
  const persistent = options.persist !== false && body.length <= MAX_ENTRY_CHARS;
  memoryCache.set(key, {
    body,
    expiresAt: now + options.ttlMs,
    staleUntil: now + options.ttlMs + (options.staleMs ?? 7 * 24 * 60 * 60 * 1_000),
    lastAccessed: now,
    persistent,
  });
  trimMemoryCache();
  if (persistent) persistCache();
}

/** Cache public catalog responses, dedupe concurrent reads and use saved data when offline. */
export async function cachedCatalogRequest<T>(key: string, load: () => Promise<T>, options: CacheOptions): Promise<T> {
  const cacheKey = `catalog:${key}`;
  const cached = getEntry(cacheKey);
  const active = activeRequests.get(cacheKey);
  if (active) return JSON.parse(await active) as T;
  if (cached?.fresh && !options.forceRefresh) return JSON.parse(cached.entry.body) as T;

  const request = (async () => {
    try {
      const result = await load();
      const body = JSON.stringify(result);
      if (typeof body === 'string') saveEntry(cacheKey, body, options);
      return typeof body === 'string' ? body : 'null';
    } catch (error) {
      if (cached?.entry) return cached.entry.body;
      throw error;
    }
  })();
  activeRequests.set(cacheKey, request);
  try { return JSON.parse(await request) as T; }
  finally { activeRequests.delete(cacheKey); }
}

export const catalogCacheTtl = {
  search: 2 * 60 * 1_000,
  discovery: 8 * 60 * 1_000,
  detail: 30 * 60 * 1_000,
};
