import { apiTrackToTrack, getPlayerState, listServerFavorites } from "./api";
import { usePlayer } from "../stores/player";
import type { ApiTrack, Paged } from "./api";

/** Fetch all account favorites first; do not apply a partial list after an error. */
export async function fetchAllAccountFavorites(
  fetchPage: (page: number, limit: number) => Promise<Paged<{ track: ApiTrack }>> = listServerFavorites,
): Promise<ApiTrack[]> {
  const items = new Map<string, ApiTrack>();
  const limit = 50;
  for (let page = 1; ; page++) {
    const result = await fetchPage(page, limit);
    if (!Array.isArray(result.items) || !Number.isSafeInteger(result.pages) || result.pages < 0 || result.pages > 1000) {
      throw new Error("The account returned an invalid favorites list.");
    }
    for (const item of result.items) items.set(item.track.id, item.track);
    if (page >= result.pages) return [...items.values()];
  }
}

/** Only adds server favorites; never sends local files or removes local data. */
export async function refreshAccountFavorites(): Promise<number> {
  const email = usePlayer.getState().signedInEmail;
  if (!email) throw new Error("Sign in before syncing favorites.");
  const initial = await getPlayerState();
  const fetched = await fetchAllAccountFavorites();
  const final = await getPlayerState();
  if (!initial.userId || initial.userId !== final.userId || usePlayer.getState().signedInEmail !== email) {
    throw new Error("Your account changed during sync. Please try again.");
  }
  const tracks = fetched.map(apiTrackToTrack);
  usePlayer.getState().addOnlineTracks(tracks);
  usePlayer.setState((state) => ({ favorites: [...new Set([...state.favorites, ...tracks.map((track) => track.id)])] }));
  return tracks.length;
}
