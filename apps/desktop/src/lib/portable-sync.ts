import type { TrackSnapshot } from "../types";

/**
 * Local IDs in the native library are absolute file paths. Never transmit them,
 * artwork data URLs, signed URLs, or audio contents as account metadata.
 * This conversion is deliberately independent of networking and persistence.
 */
export type PortableTrack = {
  id: string;
  title: string;
  reciter: string;
  album: string;
  duration: number;
  source: "local" | "online";
  onlineId?: string;
  slug?: string;
  year?: number;
};
export type PortablePlaylist = { id: string; name: string; ids: string[] };
export type LocalPlaylist = { id: string; name: string; ids: string[] };
export type LocalIdentityMap = Record<string, string>;

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const objectId = /^[0-9a-f]{24}$/i;

/** Convert references using a device-local identity map. Persist the returned map locally only. */
export function buildPortableLibrary(input: {
  tracks: Record<string, TrackSnapshot>;
  playlists: LocalPlaylist[];
  favorites: string[];
  identities: LocalIdentityMap;
  makeId: () => string;
}): { tracks: PortableTrack[]; playlists: PortablePlaylist[]; favorites: string[]; identities: LocalIdentityMap; unresolved: string[] } {
  const identities = { ...input.identities };
  const ids = new Map<string, string>();
  const assigned = new Set<string>();
  const tracks: PortableTrack[] = [];
  for (const [localId, track] of Object.entries(input.tracks)) {
    // Browser blob IDs do not survive a restart. Downloaded tracks are represented
    // as their online catalog identity, never by their device download path.
    if (localId.startsWith("browser-file:") || localId.startsWith("blob:")) continue;
    const catalog = (track.source === "online" || track.source === "download") && track.onlineId && objectId.test(track.onlineId);
    let id: string;
    if (catalog) id = `online:${track.onlineId!.toLowerCase()}`;
    else {
      let identity = identities[localId];
      if (!identity) identity = input.makeId();
      if (!uuid.test(identity)) throw new Error("Portable local identity must be a random version 4 UUID.");
      id = `local:${identity.toLowerCase()}`;
      if (assigned.has(id)) throw new Error("Two local recordings cannot share a portable identity.");
      identities[localId] = identity;
    }
    assigned.add(id);
    ids.set(localId, id);
    tracks.push({ id, title: track.title, reciter: track.reciter, album: track.album, duration: track.duration, source: catalog ? "online" : "local", ...(catalog ? { onlineId: track.onlineId!.toLowerCase(), ...(track.slug ? { slug: track.slug } : {}) } : {}), ...(track.year === undefined ? {} : { year: track.year }) });
  }
  // Unresolved references stay on this device and must be surfaced before a sync
  // can replace anything; never silently treat them as deletions.
  const unresolved = new Set<string>();
  const references = (values: string[]) => values.flatMap((value) => {
    const id = ids.get(value);
    if (id) return [id];
    unresolved.add(value);
    return [];
  });
  return {
    tracks,
    playlists: input.playlists.map((playlist) => ({ id: playlist.id, name: playlist.name, ids: references(playlist.ids) })),
    favorites: references(input.favorites),
    identities,
    unresolved: [...unresolved],
  };
}

/** Merge independent keyed values without silently resolving conflicts or deleting either copy. */
export function compareSyncItems<T>(local: Record<string, T>, remote: Record<string, T>, equal: (a: T, b: T) => boolean) {
  const merged = { ...local };
  const conflicts: { id: string; local: T; remote: T }[] = [];
  for (const [id, value] of Object.entries(remote)) {
    if (!Object.prototype.hasOwnProperty.call(local, id)) merged[id] = value;
    else if (!equal(local[id], value)) conflicts.push({ id, local: local[id], remote: value });
  }
  return { merged, conflicts };
}

/**
 * Three-way merge for a keyed sync collection. Missing keys are deletions.
 * A changed value is adopted only when the other side still equals the base;
 * concurrent divergent edits (including delete vs edit) require a decision.
 * Callers must keep the base per account and per device, never globally.
 */
export function mergeSyncCollection<T>(base: Record<string, T>, local: Record<string, T>, remote: Record<string, T>, equal: (a: T, b: T) => boolean) {
  type Side = { present: false } | { present: true; value: T };
  const get = (source: Record<string, T>, id: string): Side => Object.prototype.hasOwnProperty.call(source, id) ? { present: true, value: source[id]! } : { present: false };
  const same = (a: Side, b: Side) => a.present === b.present && (!a.present || (b.present && equal(a.value, b.value)));
  const merged: Record<string, T> = Object.create(null) as Record<string, T>;
  const conflicts: { id: string; base: Side; local: Side; remote: Side }[] = [];
  for (const id of new Set([...Object.keys(base), ...Object.keys(local), ...Object.keys(remote)])) {
    const before = get(base, id), here = get(local, id), there = get(remote, id);
    let choice: Side;
    if (same(here, there)) choice = here;
    else if (same(before, here)) choice = there;
    else if (same(before, there)) choice = here;
    else { conflicts.push({ id, base: before, local: here, remote: there }); continue; }
    if (choice.present) merged[id] = choice.value;
  }
  return { merged, conflicts };
}
