"use client";

import { Play } from "lucide-react";
import { usePlayerStore } from "@/lib/player/store";
import type { PlayerTrack } from "@/lib/player/types";
import { useListenGate } from "@/app/player/listen-gate";

export function PlayTrackButton({ track, label, className }: { track: PlayerTrack; label: string; className: string }) {
  const playTrack = usePlayerStore((state) => state.playTrack);
  const guardListening = useListenGate();
  return <button className={className} type="button" aria-label={label} onClick={() => guardListening(() => playTrack(track), { title: track.title })}>
    <Play size={16} fill="currentColor" aria-hidden="true" />
  </button>;
}
