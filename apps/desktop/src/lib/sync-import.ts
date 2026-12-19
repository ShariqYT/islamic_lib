import type { LocalIdentityMap } from "./portable-sync";
import type { SyncDocument } from "./sync-plan";
import type { TrackSnapshot } from "../types";

/** Reconstitute portable references without pretending files from another device exist locally. */
export function importSyncData(data: SyncDocument, snapshots: Record<string, TrackSnapshot>, existingIdentities: LocalIdentityMap) {
  const identities = { ...existingIdentities };
  const localByPortable = new Map<string, string>();
  for (const [id, track] of Object.entries(snapshots)) {
    if ((track.source === "online" || track.source === "download") && track.onlineId) localByPortable.set(`online:${track.onlineId.toLowerCase()}`, id);
    else if (identities[id]) localByPortable.set(`local:${identities[id]!.toLowerCase()}`, id);
  }
  const nextSnapshots = { ...snapshots };
  const lookup = new Map<string, string>();
  for (const track of data.tracks) {
    const id = localByPortable.get(track.id) ?? (track.source === "online" ? track.onlineId! : `sync:${track.id.slice(6)}`);
    const current = nextSnapshots[id];
    if (track.source === "local") identities[id] = track.id.slice(6);
    lookup.set(track.id, id);
    nextSnapshots[id] = {
      ...current, id, title: track.title, reciter: track.reciter, album: track.album, duration: track.duration,
      palette: current?.palette ?? "indigo", mark: track.title.slice(0, 1) || "ن",
      source: current?.source ?? track.source, ...(track.onlineId ? { onlineId: track.onlineId } : {}),
      ...(track.slug ? { slug: track.slug } : {}), ...(track.year === undefined ? {} : { year: track.year }),
    };
  }
  const reference = (id: string) => {
    const result = lookup.get(id);
    if (!result) throw new Error("Synced data is missing track metadata. No changes were applied.");
    return result;
  };
  return {
    identities,
    trackSnapshots: nextSnapshots,
    playlists: data.playlists.map((playlist) => ({ ...playlist, ids: playlist.ids.map(reference) })),
    favorites: data.favorites.map(reference),
    recentIds: data.recentIds.map(reference),
    playCounts: Object.fromEntries(data.insights.map((item) => [reference(item.id), item.plays])),
    listeningSeconds: Object.fromEntries(data.insights.map((item) => [reference(item.id), item.seconds])),
  };
}
