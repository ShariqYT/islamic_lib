"use client";

import { LoaderCircle, Shuffle } from "lucide-react";
import { useI18n } from "@/app/ui/i18n";
import { fill } from "@/lib/i18n/fill";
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
export function StationPlayButton({ mood, title, tracks, size = "lg", label }: {
  mood: string;
  title: string;
  tracks?: PlayerTrack[];
  size?: "sm" | "md" | "lg";
  label?: string;
}) {
  const guardListening = useListenGate();
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);

  async function load(): Promise<PlayerTrack[]> {
    if (tracks) return tracks;
    const response = await fetch(`/api/catalog/tracks?mood=${encodeURIComponent(mood)}&limit=50&sort=recent`);
    const result: { items?: PlayerTrack[] } = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(t.stations.loadFailed);
    return result.items ?? [];
  }

  function start() {
    guardListening(async () => {
      setLoading(true);
      try {
        const items = shuffled(await load());
        const [first, ...rest] = items;
        if (!first) {
          showToast(t.stations.stillQuiet, "info", { description: t.stations.stillQuietBody });
          return;
        }
        const store = usePlayerStore.getState();
        store.clearQueue();
        store.playTrack(first);
        for (const track of rest) store.addToQueue(track);
        if (!store.autoplay) store.setAutoplay(true);
        showToast(fill(t.stations.playTitle, { title }), "success", { description: fill(t.stations.shuffledToast, { count: items.length }) });
      } catch (error) {
        showToast(error instanceof Error ? error.message : t.stations.loadFailed, "error");
      } finally {
        setLoading(false);
      }
    }, { title: fill(t.stations.playTitle, { title }) });
  }

  return (
    <button className={`ui-btn station-play${size === "lg" ? " ui-btn-lg" : size === "sm" ? " ui-btn-sm" : ""}`} type="button" onClick={start} disabled={loading}>
      {loading ? <LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> : <Shuffle size={16} aria-hidden="true" />} {label ?? t.stations.playStation}
    </button>
  );
}
