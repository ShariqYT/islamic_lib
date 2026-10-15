"use client";

import { Link2, Play } from "lucide-react";
import { usePlayerStore } from "@/lib/player/store";
import type { PlayerTrack } from "@/lib/player/types";
import { showToast } from "@/app/ui/toast-viewport";

export function CreatorActions({ name, tracks }: { name: string; tracks: PlayerTrack[] }) {
  const playTrack = usePlayerStore((state) => state.playTrack);
  const addToQueue = usePlayerStore((state) => state.addToQueue);

  function playAll() {
    const [first, ...rest] = tracks;
    if (!first) return;
    const queued = new Set(usePlayerStore.getState().queue.map((track) => track.id));
    playTrack(first);
    for (const track of rest) if (!queued.has(track.id)) addToQueue(track);
    showToast(`Playing ${tracks.length} ${tracks.length === 1 ? "recording" : "recordings"}`, "success", { description: `by ${name}` });
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Profile link copied", "success", { description: window.location.href });
    } catch {
      showToast("Copying is unavailable in this browser.", "error");
    }
  }

  return (
    <div className="creator-hero-actions">
      <button className="ui-btn ui-btn-lg" type="button" disabled={!tracks.length} onClick={playAll}><Play size={16} fill="currentColor" aria-hidden="true" /> Play all</button>
      <button className="ui-btn ui-btn-secondary ui-btn-lg" type="button" onClick={() => void copyLink()}><Link2 size={16} aria-hidden="true" /> Copy profile link</button>
    </div>
  );
}
