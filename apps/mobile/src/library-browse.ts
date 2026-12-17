import { audioTitle } from './audio-title';
import type { LocalRecording } from './library';
export type LibrarySort = 'recent' | 'title' | 'artist' | 'album';
export type LibraryGroup = 'none' | 'artist' | 'album';
export function recordingTitle(track: LocalRecording) { return audioTitle(track.title || track.name); }
export function browseRecordings(tracks: LocalRecording[], query: string, favorites: boolean, sort: LibrarySort, group: LibraryGroup): { label: string; tracks: LocalRecording[] }[] {
  const normalized = query.trim().toLocaleLowerCase();
  const result = tracks.filter((track) => (!favorites || track.favorite) && (!normalized || [track.name, track.title, track.artist, track.album].some((value) => value?.toLocaleLowerCase().includes(normalized))));
  const value = (track: LocalRecording, field: LibrarySort) => field === 'artist' ? track.artist || '' : field === 'album' ? track.album || '' : recordingTitle(track);
  result.sort((a, b) => sort === 'recent' ? b.addedAt - a.addedAt : value(a, sort).localeCompare(value(b, sort), undefined, { sensitivity: 'base', numeric: true }) || recordingTitle(a).localeCompare(recordingTitle(b)));
  if (group === 'none') return [{ label: '', tracks: result }];
  const groups = new Map<string, LocalRecording[]>();
  for (const track of result) {
    const name = (group === 'artist' ? track.artist : track.album)?.trim() || (group === 'artist' ? 'Unknown reciter' : 'Unknown album');
    const existing = groups.get(name) ?? []; existing.push(track); groups.set(name, existing);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true })).map(([label, entries]) => ({ label, tracks: entries }));
}

const LIBRARY_VIEW_KEY = 'islamiclib-mobile-library-view-v1';
export type LibraryViewPreferences = { grid: boolean; sort: LibrarySort; group: LibraryGroup };
const DEFAULT_VIEW: LibraryViewPreferences = { grid: false, sort: 'recent', group: 'none' };
/** Persist view choices, not transient searches, selections or account data. */
export function readLibraryView(): LibraryViewPreferences {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(LIBRARY_VIEW_KEY) ?? '{}');
    if (!value || typeof value !== 'object') return { ...DEFAULT_VIEW };
    const saved = value as Partial<LibraryViewPreferences>;
    return {
      grid: saved.grid === true,
      sort: (['recent', 'title', 'artist', 'album'] as unknown[]).includes(saved.sort) ? saved.sort! : DEFAULT_VIEW.sort,
      group: (['none', 'artist', 'album'] as unknown[]).includes(saved.group) ? saved.group! : DEFAULT_VIEW.group,
    };
  } catch { return { ...DEFAULT_VIEW }; }
}
export function saveLibraryView(value: LibraryViewPreferences): boolean {
  try { localStorage.setItem(LIBRARY_VIEW_KEY, JSON.stringify(value)); return true; } catch { return false; }
}
