import type { Track } from '../types';
import { meaningfulLibraryAlbum, meaningfulLibraryReciter } from './libraryPresentation';

export type ReciterCollection = { name: string; tracks: Track[]; albumCount: number; duration?: number; untagged: boolean };
/** Keep the existing scanner grouping keys; fallback labels are not artist names. */
export function buildReciterCollections(tracks: readonly Track[]): ReciterCollection[] {
  const groups = new Map<string, Track[]>();
  for (const track of tracks) {
    if (!track.reciter) continue;
    const group = groups.get(track.reciter) ?? [];
    group.push(track);
    groups.set(track.reciter, group);
  }
  return [...groups].map(([name, items]) => ({
    name, tracks: items, untagged: !meaningfulLibraryReciter(name),
    albumCount: new Set(items.map((item) => item.album?.trim()).filter(meaningfulLibraryAlbum)).size,
    duration: items.every((item) => Number.isFinite(item.duration) && item.duration > 0) ? items.reduce((sum, item) => sum + item.duration, 0) : undefined,
  }));
}
