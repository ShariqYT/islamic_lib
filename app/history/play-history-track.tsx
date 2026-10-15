"use client";

import { usePlayerStore } from "@/lib/player/store";
import type { PlayerTrack } from "@/lib/player/types";

export function PlayHistoryTrack({ track }: { track: PlayerTrack }) {
  const playTrack = usePlayerStore((state) => state.playTrack);
  return <button className="history-play-button" type="button" onClick={() => playTrack(track)}>Play again <span aria-hidden="true">▶</span></button>;
}
