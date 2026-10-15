"use client";

import { useEffect, useState } from "react";
import { getOfflineTrack, listOfflineTracks, saveOfflineTrack } from "@/lib/player/offline-library";
import { maxOfflineTrackBytes, offlineSaveError } from "@/lib/player/offline-policy";
import type { PlayerTrack } from "@/lib/player/types";

export function OfflineSaveControl({ track }: { track: PlayerTrack }) {
  const [savedTrackId, setSavedTrackId] = useState("");
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<{ trackId: string; message: string }>({ trackId: "", message: "" });

  useEffect(() => {
    let cancelled = false;
    void getOfflineTrack(track.id).then((record) => {
      if (!cancelled) setSavedTrackId(record ? track.id : "");
    }).catch(() => {
      if (!cancelled) setFeedback({ trackId: track.id, message: "Offline storage is unavailable in this browser." });
    });
    return () => { cancelled = true; };
  }, [track.id]);

  if (!track.offlineAllowed) return null;

  async function download() {
    setPending(true);
    setFeedback({ trackId: track.id, message: "Preparing a private offline copy…" });
    try {
      if (!navigator.onLine) throw new Error("Connect to the internet before saving this recording.");
      const listing = await listOfflineTracks();
      const existingBytes = listing.find((item) => item.track.id === track.id)?.sizeBytes ?? 0;
      const currentBytes = listing.reduce((total, item) => total + item.sizeBytes, 0) - existingBytes;
      const mediaResponse = await fetch(`/api/catalog/tracks/${encodeURIComponent(track.slug)}/offline-media`, { cache: "no-store" });
      const mediaResult: { audioUrl?: string; error?: string } = await mediaResponse.json();
      if (!mediaResponse.ok || !mediaResult.audioUrl) throw new Error(mediaResult.error ?? "This recording is not available for offline listening.");
      let audioResponse: Response;
      try {
        audioResponse = await fetch(mediaResult.audioUrl, { cache: "no-store", credentials: "omit" });
      } catch {
        throw new Error("The audio could not be downloaded. Check the R2 bucket CORS settings and retry.");
      }
      if (!audioResponse.ok) throw new Error("The audio could not be downloaded. Check the R2 bucket CORS settings and retry.");
      const contentLength = Number(audioResponse.headers.get("Content-Length"));
      if (Number.isSafeInteger(contentLength) && contentLength > 0) {
        const sizeError = offlineSaveError(contentLength, currentBytes);
        if (sizeError) throw new Error(sizeError);
      }
      await navigator.storage?.persist?.().catch(() => false);
      const audio = await audioResponse.blob();
      if (audio.size > maxOfflineTrackBytes) throw new Error("This recording is larger than the 100 MB per-track offline limit.");
      await saveOfflineTrack(track, audio);
      setSavedTrackId(track.id);
      setFeedback({ trackId: track.id, message: "Saved on this device for offline listening." });
    } catch (downloadError) {
      setFeedback({ trackId: track.id, message: downloadError instanceof Error ? downloadError.message : "The recording could not be saved for offline listening." });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="offline-save-control">
      {savedTrackId === track.id ? <span className="offline-save-status" role="status">Available offline on this device</span> : (
        <button className="button button-outline" type="button" onClick={() => void download()} disabled={pending}>
          {pending ? "Saving offline…" : "Save for offline"}
        </button>
      )}
      {feedback.trackId === track.id && feedback.message && savedTrackId !== track.id && <p role="status">{feedback.message}</p>}
    </div>
  );
}
