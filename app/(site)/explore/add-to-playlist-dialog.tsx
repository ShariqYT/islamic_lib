"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, ListMusic, LoaderCircle, Lock, Globe2, Link2, Plus, X } from "lucide-react";
import type { PlayerTrack } from "@/lib/player/types";
import { showToast } from "@/app/ui/toast-viewport";

type PlaylistOption = { id: string; title: string; trackCount: number; visibility: "PUBLIC" | "UNLISTED" | "PRIVATE"; containsTrack: boolean };
type PlaylistPage = { items?: Array<{ id?: string; _id?: string; title: string; trackCount?: number; visibility?: PlaylistOption["visibility"]; containsTrack?: boolean }>; page?: number; pages?: number; error?: string };

const visibilityIcon = { PUBLIC: Globe2, UNLISTED: Link2, PRIVATE: Lock } as const;
const visibilityLabel = { PUBLIC: "Public", UNLISTED: "Unlisted", PRIVATE: "Private" } as const;

type PlaylistPageResult = { items: PlaylistOption[]; page: number; pages: number };

/** Fetches one page of the listener's playlists. Resolves to null when the session has expired. */
async function requestPlaylistPage(page: number, trackId: string, signal?: AbortSignal): Promise<PlaylistPageResult | null> {
  const response = await fetch(`/api/library/playlists?page=${page}&limit=24&trackId=${encodeURIComponent(trackId)}`, { cache: "no-store", signal });
  const result: PlaylistPage = await response.json().catch(() => ({}));
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(result.error ?? "Could not load your playlists.");
  const items = (result.items ?? []).flatMap((playlist) => {
    const id = playlist.id ?? playlist._id;
    return id ? [{ id, title: playlist.title, trackCount: playlist.trackCount ?? 0, visibility: playlist.visibility ?? "PRIVATE", containsTrack: playlist.containsTrack === true }] : [];
  });
  return { items, page: result.page ?? page, pages: result.pages ?? page };
}

export function AddToPlaylistDialog({ track, open, onOpenChange, onSignInRequired }: {
  track: PlayerTrack;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSignInRequired: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-dialog-overlay" />
        <Dialog.Content className="ui-dialog playlist-dialog">
          <Dialog.Close asChild>
            <button className="ui-icon-btn ui-dialog-close" type="button" aria-label="Close"><X size={17} aria-hidden="true" /></button>
          </Dialog.Close>
          <span className="ui-dialog-icon" aria-hidden="true"><ListMusic size={22} /></span>
          <Dialog.Title className="ui-dialog-title">Add to playlist</Dialog.Title>
          <Dialog.Description className="ui-dialog-description">Choose a playlist to add or remove “{track.title}”.</Dialog.Description>
          {/* Content unmounts when the dialog closes, so every opening starts fresh. */}
          <PlaylistPicker track={track} onOpenChange={onOpenChange} onSignInRequired={onSignInRequired} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function PlaylistPicker({ track, onOpenChange, onSignInRequired }: {
  track: PlayerTrack;
  onOpenChange: (open: boolean) => void;
  onSignInRequired: () => void;
}) {
  const [playlists, setPlaylists] = useState<PlaylistOption[]>([]);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingId, setPendingId] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [creating, setCreating] = useState(false);

  function applyPage(result: PlaylistPageResult) {
    setPlaylists((current) => result.page === 1 ? result.items : [...current, ...result.items.filter(({ id }) => !current.some((existing) => existing.id === id))]);
    setPage(result.page);
    setPages(result.pages);
  }

  const requireSignIn = useEffectEvent(() => {
    onOpenChange(false);
    onSignInRequired();
  });

  useEffect(() => {
    const controller = new AbortController();
    requestPlaylistPage(1, track.id, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (!result) requireSignIn();
        else {
          setPlaylists(result.items);
          setPage(result.page);
          setPages(result.pages);
        }
      })
      .catch((loadError: unknown) => {
        if (!controller.signal.aborted) setError(loadError instanceof Error ? loadError.message : "Could not load your playlists.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [track.id]);

  async function loadMore() {
    setLoading(true);
    setError("");
    try {
      const result = await requestPlaylistPage(page + 1, track.id);
      if (!result) {
        onOpenChange(false);
        onSignInRequired();
        return;
      }
      applyPage(result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your playlists.");
    } finally {
      setLoading(false);
    }
  }

  async function togglePlaylist(playlist: PlaylistOption) {
    setPendingId(playlist.id);
    setError("");
    try {
      const url = `/api/library/playlists/${playlist.id}/tracks`;
      const response = await fetch(playlist.containsTrack ? `${url}?trackId=${encodeURIComponent(track.id)}` : url, playlist.containsTrack
        ? { method: "DELETE" }
        : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trackId: track.id }) });
      const result: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? (playlist.containsTrack ? "Could not remove this track from the playlist." : "Could not add this track to the playlist."));
      setPlaylists((current) => current.map((item) => item.id === playlist.id ? { ...item, containsTrack: !playlist.containsTrack, trackCount: Math.max(0, item.trackCount + (playlist.containsTrack ? -1 : 1)) } : item));
      showToast(playlist.containsTrack ? `Removed from ${playlist.title}` : `Added to ${playlist.title}`, "success", { description: track.title });
    } catch (addError) {
      const message = addError instanceof Error ? addError.message : "Could not update this playlist.";
      setError(message);
      showToast(message, "error");
    } finally {
      setPendingId("");
    }
  }

  async function createAndAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    setCreating(true);
    setError("");
    try {
      const response = await fetch("/api/library/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, visibility: "PRIVATE" }),
      });
      const result: { playlist?: { id: string; title: string }; error?: string } = await response.json().catch(() => ({}));
      if (!response.ok || !result.playlist) throw new Error(result.error ?? "Could not create this playlist.");
      const created: PlaylistOption = { id: result.playlist.id, title: result.playlist.title, trackCount: 0, visibility: "PRIVATE", containsTrack: false };
      setPlaylists((current) => [created, ...current]);
      setNewTitle("");
      await togglePlaylist(created);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create this playlist.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <>
      <form className="playlist-dialog-create" onSubmit={(event) => void createAndAdd(event)}>
        <label className="visually-hidden" htmlFor={`new-playlist-${track.id}`}>New playlist name</label>
        <input id={`new-playlist-${track.id}`} className="ui-input" value={newTitle} maxLength={120} placeholder="New playlist name" onChange={(event) => setNewTitle(event.currentTarget.value)} />
        <button className="ui-btn ui-btn-soft" type="submit" disabled={creating || !newTitle.trim()}>
          {creating ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />} Create
        </button>
      </form>
      <div className="playlist-dialog-list" aria-busy={loading}>
        {playlists.map((playlist) => {
          const VisibilityIcon = visibilityIcon[playlist.visibility];
          const added = playlist.containsTrack;
          return (
            <button key={playlist.id} type="button" className="playlist-dialog-option" data-added={added ? "true" : undefined} disabled={pendingId !== ""} aria-label={`${added ? "Remove from" : "Add to"} ${playlist.title}`} onClick={() => void togglePlaylist(playlist)}>
              <span className="playlist-dialog-art" aria-hidden="true"><ListMusic size={17} /></span>
              <span className="playlist-dialog-copy">
                <strong>{playlist.title}</strong>
                <small><VisibilityIcon size={12} aria-hidden="true" /> {visibilityLabel[playlist.visibility]} · {playlist.trackCount} {playlist.trackCount === 1 ? "track" : "tracks"}</small>
              </span>
              <span className="playlist-dialog-state" aria-hidden="true">
                {pendingId === playlist.id ? <LoaderCircle className="ui-spinner" size={16} /> : added ? <Check size={17} /> : <Plus size={17} />}
              </span>
              <span className="visually-hidden">{added ? "Remove" : "Add"}</span>
            </button>
          );
        })}
        {loading ? <div className="playlist-dialog-loading"><LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> Loading your playlists…</div> : null}
        {!loading && !playlists.length && !error ? <p className="playlist-dialog-empty">You don’t have a playlist yet. Create one above, or manage them in <Link href="/library/playlists" onClick={() => onOpenChange(false)}>your library</Link>.</p> : null}
      </div>
      {error ? <p className="form-message form-error" role="alert">{error}</p> : null}
      {page < pages && !loading ? <button className="ui-btn ui-btn-ghost ui-btn-sm playlist-dialog-more" type="button" onClick={() => void loadMore()}>Load more playlists</button> : null}
    </>
  );
}
