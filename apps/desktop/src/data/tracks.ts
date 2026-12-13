import type { Track } from "../types";

/** The library starts empty in both the installed app and browser preview. */
export let tracks: Track[] = [];

export function replaceTracks(next: Track[]) {
  tracks = next;
}

export const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
