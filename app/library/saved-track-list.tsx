"use client";

import Link from "next/link";
import { useState } from "react";
import { usePlayerStore } from "@/lib/player/store";
import type { PlayerTrack } from "@/lib/player/types";

type SavedTrack = PlayerTrack & { language: string };

export function SavedTrackList({ initialTracks }: { initialTracks: SavedTrack[] }) {
  const [tracks, setTracks] = useState(initialTracks);
  const [pendingId, setPendingId] = useState("");
  const [error, setError] = useState("");
  const playTrack = usePlayerStore((state) => state.playTrack);
  const addToQueue = usePlayerStore((state) => state.addToQueue);

  async function removeTrack(trackId: string) {
    setPendingId(trackId);
    setError("");
    try {
      const response = await fetch("/api/library/favorites", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not remove this saved track.");
      setTracks((current) => current.filter((track) => track.id !== trackId));
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Could not remove this saved track.");
    } finally {
      setPendingId("");
    }
  }

  return <>
    <ul className="library-track-list">
      {tracks.map((track, index) => (
        <li className="saved-track-row" key={track.id}>
          <span className="track-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
          <div className="history-track-copy">
            <Link className="track-title" href={`/tracks/${track.slug}`}>{track.title}</Link>
            <span><Link href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link> · {track.language} · {Math.floor(track.durationSeconds / 60)}:{String(track.durationSeconds % 60).padStart(2, "0")}</span>
          </div>
          <div className="saved-track-controls">
            <button className="history-play-button" type="button" onClick={() => playTrack(track)}>Play</button>
            <button className="history-play-button" type="button" onClick={() => addToQueue(track)}>Queue</button>
            <button className="track-save" type="button" disabled={pendingId === track.id} onClick={() => void removeTrack(track.id)}>{pendingId === track.id ? "Removing…" : "Remove"}</button>
          </div>
        </li>
      ))}
    </ul>
    {error && <p className="track-action-message track-action-error" role="status">{error}</p>}
  </>;
}
