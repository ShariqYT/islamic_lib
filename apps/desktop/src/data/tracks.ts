import type { Track } from "../types";

/** Runtime library populated only by the native user's indexed local files. */
export let tracks: Track[] = [];

export function replaceTracks(next: Track[]) {
  tracks = next;
}

export const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
