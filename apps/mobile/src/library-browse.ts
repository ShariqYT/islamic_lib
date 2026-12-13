import type { LocalRecording } from './library';
export type LibrarySort = 'recent' | 'title' | 'artist' | 'album';
export type LibraryGroup = 'none' | 'artist' | 'album';
export function recordingTitle(track: LocalRecording) { return track.title || track.name; }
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
