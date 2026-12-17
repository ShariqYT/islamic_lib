import type { PageId, Track, TrackSnapshot } from "../types";

/** Local and downloaded recordings. Online catalog streams belong to the
 *  Online catalog only — every local collection, list and Insight keeps
 *  the two apart. */
export const isOfflineTrack = (track: Track) => track.source !== "online";
export const offlineTracks = (list: Track[]) => list.filter(isOfflineTrack);

/** Catalog selections are never removable; elsewhere only actual offline library entries qualify. */
export function removableSelectionIds(tracks: Track[], selection: readonly string[], page: PageId): string[] {
  if (page === "online") return [];
  const selected = new Set(selection);
  return tracks.filter((track) => selected.has(track.id) && isOfflineTrack(track)).map((track) => track.id);
}

/** Snapshot the fields a view needs; stored so views survive folder removal. */
export const snapshotOf = (track: Track): TrackSnapshot => ({
  id: track.id,
  title: track.title,
  reciter: track.reciter,
  album: track.album,
  duration: track.duration,
  palette: track.palette,
  mark: track.mark,
  source: track.source,
  path: track.path,
  onlineId: track.onlineId,
  slug: track.slug,
  artworkUrl: track.artworkUrl ?? null,
  year: track.year,
});

/** Snapshots fattened back into renderable tracks. */
export const snapshotToTrack = (snap: TrackSnapshot): Track => ({
  lyrics: "",
  ...snap,
  fileMissing: snap.source !== "online" && !snap.path,
});

/** Resolve id refs against the live library, falling back to snapshots.
 *  Order follows `ids`; duplicates are preserved; unknown ids drop out. */
export function resolveTrackRefs(
  ids: string[],
  tracks: Track[],
  snapshots: Record<string, TrackSnapshot>,
): Track[] {
  const byId = new Map(tracks.map((track) => [track.id, track]));
  const out: Track[] = [];
  for (const id of ids) {
    const live = byId.get(id);
    if (live) {
      out.push(live);
      continue;
    }
    const snap = snapshots[id];
    if (snap) out.push(snapshotToTrack(snap));
  }
  return out;
}

/** Offline view of a mixed live/snapshot list (insights, favorites…). */
export const offlineSnapshots = (snapshots: Record<string, TrackSnapshot>) =>
  Object.values(snapshots).filter((snap) => snap.source !== "online");
