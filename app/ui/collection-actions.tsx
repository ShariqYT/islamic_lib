"use client";

import { Link2, Play } from "lucide-react";
import { usePlayerStore } from "@/lib/player/store";
import type { PlayerTrack } from "@/lib/player/types";
import { showToast } from "@/app/ui/toast-viewport";
import { useListenGate } from "@/app/player/listen-gate";

/** Starts the first recording and queues the rest, skipping anything already in the queue. */
export function PlayAllButton({ tracks, context, size = "lg", label = "Play & queue" }: { tracks: PlayerTrack[]; context: string; size?: "md" | "lg"; label?: string }) {
  const playTrack = usePlayerStore((state) => state.playTrack);
  const addToQueue = usePlayerStore((state) => state.addToQueue);
  const guardListening = useListenGate();

  function playAll() {
    const [first, ...rest] = tracks;
    if (!first) return;
    guardListening(() => {
      const queued = new Set(usePlayerStore.getState().queue.map((track) => track.id));
      playTrack(first);
      const afterPlay = usePlayerStore.getState();
      if (afterPlay.queue[afterPlay.currentIndex]?.id !== first.id) {
        showToast("Queue is full", "error", { description: "Remove a recording from the queue and try again." });
        return;
      }
      queued.add(first.id);
      let added = 0;
      for (const track of rest) {
        if (queued.has(track.id)) continue;
        const before = usePlayerStore.getState().queue.length;
        addToQueue(track);
        if (usePlayerStore.getState().queue.length === before) break;
        queued.add(track.id);
        added += 1;
      }
      const skipped = rest.filter((track) => !queued.has(track.id)).length;
      showToast(`Playing ${first.title}`, "success", { description: `${context} · ${added} added to queue${skipped ? ` · ${skipped} not added (queue full)` : ""}` });
    }, { title: context });
  }

  return (
    <button className={`ui-btn${size === "lg" ? " ui-btn-lg" : ""}`} type="button" disabled={!tracks.length} onClick={playAll}>
      <Play size={16} fill="currentColor" aria-hidden="true" /> {label}
    </button>
  );
}

/** Copies a link to the current page (or to `path`) and confirms with a toast. */
export function CopyLinkButton({ label = "Copy link", copiedMessage = "Link copied", path, size = "lg" }: { label?: string; copiedMessage?: string; path?: string; size?: "md" | "lg" }) {
  async function copy() {
    const url = path ? new URL(path, window.location.origin).toString() : window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      showToast(copiedMessage, "success", { description: url });
    } catch {
      showToast("Copying is unavailable in this browser.", "error", { description: url });
    }
  }

  return (
    <button className={`ui-btn ui-btn-secondary${size === "lg" ? " ui-btn-lg" : ""}`} type="button" onClick={() => void copy()}>
      <Link2 size={16} aria-hidden="true" /> {label}
    </button>
  );
}
