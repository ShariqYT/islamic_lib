"use client";

import Link from "next/link";
import { useState } from "react";
import { Heart, HeartOff, LoaderCircle } from "lucide-react";
import type { PlayerTrack } from "@/lib/player/types";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import { showToast } from "@/app/ui/toast-viewport";

type SavedTrack = PlayerTrack & { language: string; album?: { title: string; slug: string } | null };
type SavedTrackEntry = SavedTrack | { savedAt?: string | Date; track: SavedTrack };

/** Accepts the favorites service rows ({ savedAt, track }) as well as plain track objects. */
export function SavedTrackList({ initialTracks, offset = 0 }: { initialTracks: SavedTrackEntry[]; offset?: number }) {
  const [tracks, setTracks] = useState<SavedTrack[]>(() => initialTracks.map((entry) => "track" in entry ? entry.track : entry));
  const [pendingId, setPendingId] = useState("");

  async function removeTrack(track: SavedTrack) {
    setPendingId(track.id);
    try {
      const response = await fetch("/api/library/favorites", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId: track.id }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not remove this saved track.");
      setTracks((current) => current.filter((item) => item.id !== track.id));
      showToast("Removed from liked nasheeds", "success", { description: track.title });
    } catch (removeError) {
      showToast(removeError instanceof Error ? removeError.message : "Could not remove this saved track.", "error");
    } finally {
      setPendingId("");
    }
  }

  if (!tracks.length) {
    return (
      <div className="ui-empty library-empty-card">
        <span className="ui-empty-icon"><Heart size={24} aria-hidden="true" /></span>
        <h3>Nothing liked yet.</h3>
        <p>Choose “Save to library” from any track’s menu and it will be kept here.</p>
        <Link className="ui-btn" href="/explore">Find something to love</Link>
      </div>
    );
  }

  return (
    <TrackList label="Liked nasheeds">
      {tracks.map((track, index) => (
        <li key={track.id}>
          <TrackCard
            track={track}
            position={offset + index + 1}
            meta={<button className="ui-btn ui-btn-ghost ui-btn-sm saved-track-remove" type="button" disabled={pendingId === track.id} onClick={() => void removeTrack(track)} aria-label={`Remove ${track.title} from liked nasheeds`}>
              {pendingId === track.id ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <HeartOff size={15} aria-hidden="true" />} Unlike
            </button>}
          />
        </li>
      ))}
    </TrackList>
  );
}
