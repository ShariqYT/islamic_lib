import type { Track } from "../types";

/** Local and downloaded recordings. Online catalog streams belong to the
 *  Online catalog only — every local collection, list and Insight keeps
 *  the two apart. */
export const isOfflineTrack = (track: Track) => track.source !== "online";
export const offlineTracks = (list: Track[]) => list.filter(isOfflineTrack);
