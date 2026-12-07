/**
 * Device-local favorites store — single source of truth for 'fl.favorites'.
 * Shared by the Player tab rows, the Now Playing heart button and (via the
 * same AsyncStorage key) anything else that hearts a local track. Online
 * tracks keep their own server-backed favorite state instead.
 */
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'fl.favorites';

let cache: Set<string> | null = null;
const listeners = new Set<(ids: Set<string>) => void>();

async function readIds(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? (parsed as string[]) : []);
  } catch {
    return new Set();
  }
}

async function ensureLoaded(): Promise<Set<string>> {
  if (cache === null) cache = await readIds();
  return cache;
}

async function persist(): Promise<void> {
  const ids = cache ?? new Set<string>();
  await AsyncStorage.setItem(KEY, JSON.stringify([...ids]));
}

function notify() {
  const snapshot = new Set(cache ?? []);
  listeners.forEach((listener) => listener(snapshot));
}

async function toggle(id: string): Promise<Set<string>> {
  const current = await ensureLoaded();
  if (current.has(id)) current.delete(id);
  else current.add(id);
  await persist();
  notify();
  return new Set(current);
}

/** Subscribe to favorite changes (fires on every toggle anywhere). */
export function useFavorites(): {
  favoriteIds: Set<string>;
  toggleFavorite: (id: string) => void;
  isFavorite: (id: string) => boolean;
} {
  const [ids, setIds] = useState<Set<string>>(() => cache ?? new Set());
  const toggleFavorite = useCallback((id: string) => {
    toggle(id).catch(() => {});
  }, []);
  const isFavorite = useCallback((id: string) => ids.has(id), [ids]);

  useEffect(() => {
    let alive = true;
    ensureLoaded().then((loaded) => {
      if (alive) setIds(new Set(loaded));
    });
    const listener = (snapshot: Set<string>) => setIds(new Set(snapshot));
    listeners.add(listener);
    return () => {
      alive = false;
      listeners.delete(listener);
    };
  }, []);

  return {
    favoriteIds: ids,
    toggleFavorite,
    isFavorite,
  };
}
