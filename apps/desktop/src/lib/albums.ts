import type { Track } from '../types';
import { meaningfulLibraryAlbum, meaningfulLibraryReciter } from './libraryPresentation';

export type AlbumCollection = { name: string; tracks: Track[]; reciter: string; year?: number; duration?: number; untagged: boolean };
/** Preserve the scanner's existing grouping keys and order; do not invent missing tags. */
export function buildAlbumCollections(tracks: readonly Track[]): AlbumCollection[] {
  const groups = new Map<string, Track[]>();
  for (const track of tracks) {
    if (!track.album) continue;
    const group = groups.get(track.album) ?? [];
    group.push(track); groups.set(track.album, group);
  }
  return [...groups].map(([name, items]) => {
    const reciters = [...new Set(items.map((item) => item.reciter?.trim()).filter(meaningfulLibraryReciter))];
    const years = [...new Set(items.map((item) => item.year).filter((year): year is number => Number.isInteger(year) && !!year && year > 0))];
    const duration = items.every((item) => Number.isFinite(item.duration) && item.duration > 0) ? items.reduce((total, item) => total + item.duration, 0) : undefined;
    return { name, tracks: items, reciter: reciters.length === 0 ? 'On this device' : reciters.length === 1 ? reciters[0]! : 'Various reciters', year: years.length === 1 ? years[0] : undefined, duration, untagged: !meaningfulLibraryAlbum(name) };
  });
}
export function shuffleAlbumTracks(tracks: readonly Track[], random = Math.random): Track[] {
  const shuffled = [...tracks];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  return shuffled;
}
