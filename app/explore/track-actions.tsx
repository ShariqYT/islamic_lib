"use client";

import Link from "next/link";
import { useState } from "react";
import { Heart, ListMusic, ListPlus, LoaderCircle, MoreHorizontal, Play, X } from "lucide-react";
import { usePlayerStore } from "@/lib/player/store";
import type { PlayerTrack } from "@/lib/player/types";
import { showToast } from "@/app/ui/toast-viewport";

export function TrackActions({ track }: { track: PlayerTrack }) {
  const playTrack = usePlayerStore((state) => state.playTrack);
  const addToQueue = usePlayerStore((state) => state.addToQueue);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [playlistPickerOpen, setPlaylistPickerOpen] = useState(false);
  const [playlists, setPlaylists] = useState<Array<{ id: string; title: string }>>([]);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState("");
  const [playlistLoading, setPlaylistLoading] = useState(false);
  const [playlistPage, setPlaylistPage] = useState(0);
  const [playlistPages, setPlaylistPages] = useState(0);
  const [actionsOpen, setActionsOpen] = useState(false);

  async function saveTrack() {
    setPending(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch("/api/library/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId: track.id }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Sign in to save tracks to your library.");
      setMessage("Saved to your library.");
      showToast("Saved to your library.");
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "Could not save this track.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPending(false);
    }
  }

  async function loadPlaylistPage(page: number) {
    setPlaylistLoading(true);
    try {
      const response = await fetch(`/api/library/playlists?page=${page}&limit=24`, { cache: "no-store" });
      const result: { items?: Array<{ _id?: string; id?: string; title: string }>; page?: number; pages?: number; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Sign in to add tracks to a playlist.");
      const items = (result.items ?? []).flatMap((playlist) => {
        const id = playlist.id ?? playlist._id;
        return id ? [{ id, title: playlist.title }] : [];
      });
      setPlaylists((current) => page === 1 ? items : [...current, ...items.filter(({ id }) => !current.some((existing) => existing.id === id))]);
      setPlaylistPage(result.page ?? page);
      setPlaylistPages(result.pages ?? page);
      setSelectedPlaylistId((current) => current || items[0]?.id || "");
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "Could not load your playlists.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPlaylistLoading(false);
    }
  }

  function togglePlaylistPicker() {
    setError("");
    setMessage("");
    if (playlistPickerOpen) {
      setPlaylistPickerOpen(false);
      return;
    }
    setPlaylistPickerOpen(true);
    setActionsOpen(false);
    setPlaylists([]);
    setSelectedPlaylistId("");
    setPlaylistPage(0);
    setPlaylistPages(0);
    void loadPlaylistPage(1);
  }

  async function addToPlaylist() {
    if (!selectedPlaylistId) return;
    setPending(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/library/playlists/${selectedPlaylistId}/tracks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId: track.id }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not add this track to the playlist.");
      const playlist = playlists.find(({ id }) => id === selectedPlaylistId);
      setMessage(`Added to ${playlist?.title ?? "playlist"}.`);
      showToast(`Added to ${playlist?.title ?? "your playlist"}.`);
      setPlaylistPickerOpen(false);
    } catch (addError) {
      const message = addError instanceof Error ? addError.message : "Could not add this track to the playlist.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="track-actions">
      <button className="track-play-action" type="button" onClick={() => playTrack(track)}><Play size={14} fill="currentColor" aria-hidden="true" /><span>Play</span></button>
      <button className="track-more-action" type="button" aria-label={`More actions for ${track.title}`} aria-expanded={actionsOpen} onClick={() => setActionsOpen((open) => !open)}>{actionsOpen ? <X size={17} aria-hidden="true" /> : <MoreHorizontal size={19} aria-hidden="true" />}</button>
      {actionsOpen && <div className="track-action-menu" role="group" aria-label={`Actions for ${track.title}`}>
        <button type="button" onClick={() => { addToQueue(track); setMessage("Added to the queue."); setError(""); setActionsOpen(false); showToast("Added to your queue."); }}><ListPlus size={15} aria-hidden="true" /> Add to queue</button>
        <button type="button" disabled={pending} onClick={() => { setActionsOpen(false); void saveTrack(); }}>{pending ? <LoaderCircle className="is-spinning" size={15} /> : <Heart size={15} aria-hidden="true" />} Save to library</button>
        <button type="button" disabled={playlistLoading} aria-expanded={playlistPickerOpen} onClick={togglePlaylistPicker}>{playlistLoading ? <LoaderCircle className="is-spinning" size={15} /> : <ListMusic size={15} aria-hidden="true" />} Add to playlist</button>
      </div>}
      {playlistPickerOpen && <div className="track-playlist-picker">
        {playlistLoading ? <span>Loading your playlists…</span> : playlists.length ? <>
          <label htmlFor={`playlist-picker-${track.id}`}>Choose a playlist</label>
          <select id={`playlist-picker-${track.id}`} value={selectedPlaylistId} onChange={(event) => setSelectedPlaylistId(event.currentTarget.value)}>
            {playlists.map((playlist) => <option key={playlist.id} value={playlist.id}>{playlist.title}</option>)}
          </select>
          <button type="button" disabled={pending || !selectedPlaylistId} onClick={() => void addToPlaylist()}>{pending ? "Adding…" : "Add track"}</button>
          {playlistPage < playlistPages && <button type="button" className="playlist-load-more" disabled={playlistLoading} onClick={() => void loadPlaylistPage(playlistPage + 1)}>{playlistLoading ? "Loading…" : "Load more playlists"}</button>}
        </> : <span>You don’t have a playlist yet. <Link href="/library">Create one in your library</Link>.</span>}
      </div>}
      {message && <span className="visually-hidden" role="status">{message}</span>}
      {error && <span className="visually-hidden" role="alert">{error} {error.toLowerCase().includes("sign in") && <Link href="/login">Sign in</Link>}</span>}
    </div>
  );
}
