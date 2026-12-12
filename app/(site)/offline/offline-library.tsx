"use client";

import { ArrowUpRight as UiArrowUpRight } from "lucide-react";


import { Play as UiPlay } from "lucide-react";


import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { listOfflineTracks, removeOfflineTrack, type OfflineTrackMetadata } from "@/lib/player/offline-library";
import { usePlayerStore } from "@/lib/player/store";
import { useListenGate } from "@/app/player/listen-gate";

export function OfflineLibrary() {
  const [tracks, setTracks] = useState<OfflineTrackMetadata[]>([]);
  const [message, setMessage] = useState("Checking this device…");
  const playTrack = usePlayerStore((state) => state.playTrack);
  const guardListening = useListenGate();

  const refresh = useCallback(async () => {
    try {
      const saved = await listOfflineTracks();
      saved.sort((left, right) => right.savedAt.localeCompare(left.savedAt));
      setTracks(saved);
      setMessage(saved.length ? "" : "No recordings are saved on this device yet.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Offline storage could not be opened.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void listOfflineTracks().then((saved) => {
      if (cancelled) return;
      saved.sort((left, right) => right.savedAt.localeCompare(left.savedAt));
      setTracks(saved);
      setMessage(saved.length ? "" : "No recordings are saved on this device yet.");
    }).catch((error: unknown) => {
      if (!cancelled) setMessage(error instanceof Error ? error.message : "Offline storage could not be opened.");
    });
    return () => { cancelled = true; };
  }, []);

  async function remove(trackId: string, title: string) {
    try {
      await removeOfflineTrack(trackId);
      await refresh();
      setMessage(`${title} was removed from this device.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The recording could not be removed.");
    }
  }

  const totalBytes = tracks.reduce((total, item) => total + item.sizeBytes, 0);

  return (
    <main className="subpage page-width offline-library-page">
      <div className="section-kicker"><span>ON THIS DEVICE</span><span className="kicker-line" /> OFFLINE LISTENING</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Private browser storage</p>
        <h1>Your offline<br /><em>recordings.</em></h1>
        <p className="subpage-lede">Saved audio stays in this browser on this device. It is not synced to your account or available to other listeners.</p>
        <div className="offline-library-summary"><span>{tracks.length} {tracks.length === 1 ? "recording" : "recordings"}</span><span>{formatBytes(totalBytes)} of 500 MB</span></div>
      </div>
      {tracks.length ? <ul className="offline-track-list">
        {tracks.map(({ track, savedAt, sizeBytes }) => (
          <li key={track.id}>
            <div className="offline-track-copy"><strong>{track.title}</strong><span>{track.primaryArtist.name} · {formatBytes(sizeBytes)} · saved {new Date(savedAt).toLocaleDateString()}</span></div>
            <div className="offline-track-actions">
              <button className="button button-dark" type="button" onClick={() => guardListening(() => playTrack(track), { title: track.title, allowOffline: true })}>Play offline <UiPlay size={16} aria-hidden="true" /></button>
              <button className="text-link dark-link" type="button" onClick={() => void remove(track.id, track.title)}>Remove</button>
            </div>
          </li>
        ))}
      </ul> : <p className="library-empty" role="status">{message}</p>}
      {message && tracks.length > 0 && <p className="offline-library-message" role="status">{message}</p>}
      <p className="offline-library-note">Downloads need an internet connection and permission from the rights holder. Offline playback works while this app is available in your browser; install it to your home screen for a more app-like experience.</p>
      <Link className="button button-outline" href="/explore">Back to Explore <UiArrowUpRight size={15} aria-hidden="true" /></Link>
    </main>
  );
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
