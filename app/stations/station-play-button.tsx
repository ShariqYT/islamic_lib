"use client";

import { LoaderCircle, Shuffle } from "lucide-react";
import { useState } from "react";
import { usePlayerStore } from "@/lib/player/store";
import type { PlayerTrack } from "@/lib/player/types";
import { showToast } from "@/app/ui/toast-viewport";
import { useListenGate } from "@/app/player/listen-gate";

function shuffled<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

/**
 * Starts a station: the recordings play in a fresh shuffled order, replacing the current queue, and autoplay
 * keeps the music going with similar nasheeds when they run out. Without `tracks` it loads them on demand.
 */
export function StationPlayButton({ mood, title, tracks, size = "lg", label = "Play station" }: {
  mood: string;
  title: string;
  tracks?: PlayerTrack[];
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const guardListening = useListenGate();
  const [loading, setLoading] = useState(false);

  async function load(): Promise<PlayerTrack[]> {
    if (tracks) return tracks;
    const response = await fetch(`/api/catalog/tracks?mood=${encodeURIComponent(mood)}&limit=50&sort=recent`);
    const result: { items?: PlayerTrack[] } = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error("This station could not be loaded.");
    return result.items ?? [];
  }

  function start() {
    guardListening(async () => {
      setLoading(true);
      try {
        const items = shuffled(await load());
        const [first, ...rest] = items;
        if (!first) {
          showToast("This station is still quiet", "info", { description: "No recordings have been added to it yet." });
          return;
        }
        const store = usePlayerStore.getState();
        store.clearQueue();
        store.playTrack(first);
        for (const track of rest) store.addToQueue(track);
        if (!store.autoplay) store.setAutoplay(true);
        showToast(`${title} station`, "success", { description: `${items.length} ${items.length === 1 ? "recording" : "recordings"} shuffled · autoplay keeps it going` });
      } catch (error) {
        showToast(error instanceof Error ? error.message : "This station could not be loaded.", "error");
      } finally {
        setLoading(false);
      }
    }, { title: `${title} station` });
  }

  return (
    <button className={`ui-btn station-play${size === "lg" ? " ui-btn-lg" : size === "sm" ? " ui-btn-sm" : ""}`} type="button" onClick={start} disabled={loading}>
      {loading ? <LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> : <Shuffle size={16} aria-hidden="true" />} {label}
    </button>
  );
}
