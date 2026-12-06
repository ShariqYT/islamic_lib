import type { Track } from "../types";
import { seedTracks } from "./seed";

/** The in-memory library. Starts with demo recordings so every feature is
 *  browsable on first launch; when a native user scans a local folder,
 *  `replaceTracks` swaps these out for their real indexed files. */
export let tracks: Track[] = [...seedTracks];

export function replaceTracks(next: Track[]) {
  tracks = next;
}

export const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
