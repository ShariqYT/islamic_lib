"use client";

import { Play } from "lucide-react";
import { usePlayerStore } from "@/lib/player/store";
import type { PlayerTrack } from "@/lib/player/types";

export function PlayTrackButton({ track, label, className }: { track: PlayerTrack; label: string; className: string }) {
  const playTrack = usePlayerStore((state) => state.playTrack);
  return <button className={className} type="button" aria-label={label} onClick={() => playTrack(track)}>
    <Play size={16} fill="currentColor" aria-hidden="true" />
  </button>;
}
