"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Trash2, X } from "lucide-react";
import { TrackActions } from "@/app/explore/track-actions";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { SelectField } from "@/app/ui/select";
import { showToast } from "@/app/ui/toast-viewport";
import type { PlayerTrack } from "@/lib/player/types";

type PlaylistTrack = { track: PlayerTrack; position: number; addedAt?: string };
type Playlist = {
  id: string;
  title: string;
  description?: string;
  visibility: "PUBLIC" | "UNLISTED" | "PRIVATE";
  tracks: PlaylistTrack[];
};

export function PlaylistEditor({ initialPlaylist }: { initialPlaylist: Playlist }) {
  const router = useRouter();
  const [title, setTitle] = useState(initialPlaylist.title);
  const [description, setDescription] = useState(initialPlaylist.description ?? "");
  const [visibility, setVisibility] = useState(initialPlaylist.visibility);
  const [tracks, setTracks] = useState(initialPlaylist.tracks);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/library/playlists/${initialPlaylist.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, visibility }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save playlist details.");
      setMessage("Playlist details saved.");
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save playlist details.");
    } finally {
      setPending(false);
    }
  }

  async function reorder(from: number, to: number) {
    if (to < 0 || to >= tracks.length) return;
    setPending(true);
    setMessage("");
    setError("");
    const reordered = [...tracks];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(to, 0, moved);
    try {
      const response = await fetch(`/api/library/playlists/${initialPlaylist.id}/tracks`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackIds: reordered.map(({ track }) => track.id) }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not reorder playlist tracks.");
      setTracks(reordered);
      setMessage("Track order saved.");
    } catch (reorderError) {
      setError(reorderError instanceof Error ? reorderError.message : "Could not reorder playlist tracks.");
    } finally {
      setPending(false);
    }
  }

  async function removeTrack(trackId: string) {
    setPending(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/library/playlists/${initialPlaylist.id}/tracks?trackId=${encodeURIComponent(trackId)}`, { method: "DELETE" });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not remove this track.");
      setTracks((current) => current.filter(({ track }) => track.id !== trackId));
      setMessage("Track removed from playlist.");
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Could not remove this track.");
    } finally {
      setPending(false);
    }
  }

  async function deletePlaylist() {
    const confirmed = await confirmAction({
      title: `Delete “${title}”?`,
      description: "This permanently removes the playlist and its track order. The recordings stay in the catalog.",
      confirmLabel: "Delete playlist",
      tone: "danger",
    });
    if (!confirmed) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(`/api/library/playlists/${initialPlaylist.id}`, { method: "DELETE" });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not delete this playlist.");
      showToast("Playlist deleted", "success", { description: title });
      router.push("/library/playlists");
      router.refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete this playlist.");
      setPending(false);
    }
  }

  return (
    <>
      <div className="playlist-detail-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> {tracks.length} {tracks.length === 1 ? "recording" : "recordings"} · {visibility.toLowerCase()}</p>
        <h1>{title}</h1>
        {visibility !== "PRIVATE" && <Link className="text-link dark-link" href={`/playlists/${initialPlaylist.id}`}>Open share page <span aria-hidden="true">↗</span></Link>}
      </div>
      <form className="playlist-edit-form" onSubmit={saveDetails}>
        <label>Playlist name<input value={title} onChange={(event) => setTitle(event.currentTarget.value)} maxLength={120} required /></label>
        <label>Description<textarea value={description} onChange={(event) => setDescription(event.currentTarget.value)} maxLength={2_000} rows={3} /></label>
        <label>Visibility<SelectField value={visibility} onValueChange={(value) => setVisibility(value as Playlist["visibility"])} options={[
          { value: "PRIVATE", label: "Private", description: "Only you can see it" },
          { value: "UNLISTED", label: "Unlisted", description: "Anyone with the link" },
          { value: "PUBLIC", label: "Public", description: "Listed in public playlists" },
        ]} /></label>
        <div className="playlist-edit-actions"><button className="button button-dark" type="submit" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>
          <button className="ui-btn ui-btn-danger-soft playlist-delete-button" type="button" disabled={pending} onClick={() => void deletePlaylist()}><Trash2 size={15} aria-hidden="true" /> Delete playlist</button>
        </div>
      </form>
      {message && <p className="form-message form-success" role="status">{message}</p>}
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <section className="playlist-editor-tracks" aria-labelledby="playlist-tracks-heading">
        <div className="search-result-heading"><h2 id="playlist-tracks-heading">Tracks in this playlist</h2><Link className="text-link dark-link" href="/search">Browse catalog <span aria-hidden="true">→</span></Link></div>
        {tracks.length ? <ol className="playlist-editor-list">
          {tracks.map(({ track }, index) => <li key={track.id}>
            <span className="catalog-track-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <div className="playlist-editor-track-copy"><Link href={`/tracks/${track.slug}`}>{track.title}</Link><span><Link href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link> · {track.language}</span></div>
            <div className="playlist-track-controls">
              <button className="ui-icon-btn" type="button" aria-label={`Move ${track.title} up`} disabled={pending || index === 0} onClick={() => void reorder(index, index - 1)}><ArrowUp size={15} aria-hidden="true" /></button>
              <button className="ui-icon-btn" type="button" aria-label={`Move ${track.title} down`} disabled={pending || index === tracks.length - 1} onClick={() => void reorder(index, index + 1)}><ArrowDown size={15} aria-hidden="true" /></button>
              <button className="ui-icon-btn" type="button" aria-label={`Remove ${track.title} from this playlist`} disabled={pending} onClick={() => void removeTrack(track.id)}><X size={15} aria-hidden="true" /></button>
            </div>
            <TrackActions track={track} />
          </li>)}
        </ol> : <div className="catalog-empty"><span className="empty-label">READY FOR A FIRST TRACK</span><h2>This playlist is empty.</h2><p>Browse published recordings, then use “Add to playlist” on a track.</p><Link className="button button-dark" href="/search">Find recordings <span aria-hidden="true">→</span></Link></div>}
      </section>
    </>
  );
}
