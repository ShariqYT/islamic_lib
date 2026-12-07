import type { Track } from "../types";

/** The local library starts empty and is populated by the user's audio scan. */
export let tracks: Track[] = [];

export function replaceTracks(next: Track[]) {
  tracks = next;
}

export const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
