"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, ExternalLink, LoaderCircle, Music2, Save, Search, Trash2, X } from "lucide-react";
import { collectionLanguages, formatListeningTime, languageSummary } from "@/app/catalog/catalog-track-list";
import { CollectionCover, CollectionHero, PlaylistVisibilityBadge, SectionHeader } from "@/app/ui/collection-card";
import { CopyLinkButton, PlayAllButton } from "@/app/ui/collection-actions";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { SelectField } from "@/app/ui/select";
import { PaginationButtons } from "@/app/ui/pagination-buttons";
import { showToast } from "@/app/ui/toast-viewport";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import type { PlayerTrack } from "@/lib/player/types";

type PlaylistTrack = { track: PlayerTrack; position: number; addedAt?: string };
type Visibility = "PUBLIC" | "UNLISTED" | "PRIVATE";
type Playlist = {
  id: string;
  title: string;
  description?: string;
  visibility: Visibility;
  tracks: PlaylistTrack[];
};

const visibilityOptions = [
  { value: "PRIVATE", label: "Private", description: "Only you can see it" },
  { value: "UNLISTED", label: "Unlisted", description: "Anyone with the link" },
  { value: "PUBLIC", label: "Public", description: "Listed in public playlists" },
];



const tracksPerPage = 50;
export function PlaylistEditor({ initialPlaylist }: { initialPlaylist: Playlist }) {
  const router = useRouter();
  const [title, setTitle] = useState(initialPlaylist.title);
  const [description, setDescription] = useState(initialPlaylist.description ?? "");
  const [visibility, setVisibility] = useState(initialPlaylist.visibility);
  const [saved, setSaved] = useState({ title: initialPlaylist.title, description: initialPlaylist.description ?? "", visibility: initialPlaylist.visibility });
  const [tracks, setTracks] = useState(initialPlaylist.tracks);
  const [trackPage, setTrackPage] = useState(1);
  const [pending, setPending] = useState(false);
  const [saving, setSaving] = useState(false);
  const dirty = title !== saved.title || description !== saved.description || visibility !== saved.visibility;

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setSaving(true);
    try {
      const response = await fetch(`/api/library/playlists/${initialPlaylist.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, visibility }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save playlist details.");
      setSaved({ title, description, visibility });
      showToast("Playlist details saved", "success", { description: title });
      router.refresh();
    } catch (saveError) {
      showToast(saveError instanceof Error ? saveError.message : "Could not save playlist details.", "error");
    } finally {
      setPending(false);
      setSaving(false);
    }
  }

  async function reorder(from: number, to: number) {
    if (to < 0 || to >= tracks.length) return;
    setPending(true);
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
    } catch (reorderError) {
      showToast(reorderError instanceof Error ? reorderError.message : "Could not reorder playlist tracks.", "error");
    } finally {
      setPending(false);
    }
  }

  async function removeTrack(track: PlayerTrack) {
    setPending(true);
    try {
      const response = await fetch(`/api/library/playlists/${initialPlaylist.id}/tracks?trackId=${encodeURIComponent(track.id)}`, { method: "DELETE" });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not remove this track.");
      setTracks((current) => current.filter((entry) => entry.track.id !== track.id));
      showToast("Removed from playlist", "success", { description: track.title });
    } catch (removeError) {
      showToast(removeError instanceof Error ? removeError.message : "Could not remove this track.", "error");
    } finally {
      setPending(false);
    }
  }

  async function deletePlaylist() {
    const confirmed = await confirmAction({
      title: `Delete “${saved.title}”?`,
      description: "This permanently removes the playlist and its track order. The recordings stay in the catalog.",
      confirmLabel: "Delete playlist",
      tone: "danger",
    });
    if (!confirmed) return;
    setPending(true);
    try {
      const response = await fetch(`/api/library/playlists/${initialPlaylist.id}`, { method: "DELETE" });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not delete this playlist.");
      showToast("Playlist deleted", "success", { description: saved.title });
      router.push("/library/playlists");
      router.refresh();
    } catch (deleteError) {
      showToast(deleteError instanceof Error ? deleteError.message : "Could not delete this playlist.", "error");
      setPending(false);
    }
  }

  const playerTracks = tracks.map(({ track }) => track);
  const trackPages = Math.max(1, Math.ceil(tracks.length / tracksPerPage));
  // Removing the last recordings on the final page falls back to the new last page.
  const currentTrackPage = Math.min(trackPage, trackPages);
  const pageOffset = (currentTrackPage - 1) * tracksPerPage;
  const totalSeconds = playerTracks.reduce((sum, track) => sum + track.durationSeconds, 0);
  const languages = collectionLanguages(playerTracks);
  const shareable = saved.visibility !== "PRIVATE";

  return (
    <>
      <CollectionHero
        id="playlist-title"
        cover={<CollectionCover kind="playlist" title={saved.title} size="lg" artworkUrls={playerTracks.map((track) => track.artworkUrl)} />}
        badge={<PlaylistVisibilityBadge visibility={saved.visibility} />}
        title={saved.title}
        description={saved.description || undefined}
        stats={[
          { label: tracks.length === 1 ? "Recording" : "Recordings", value: tracks.length },
          { label: "Total length", value: totalSeconds ? formatListeningTime(totalSeconds) : "—" },
          ...(languages.length ? [{ label: languageSummary(languages), value: languages.length }] : []),
        ]}
        actions={<>
          <PlayAllButton tracks={playerTracks} context={saved.title} />
          {shareable ? <Link className="ui-btn ui-btn-secondary ui-btn-lg" href={`/playlists/${initialPlaylist.id}`}><ExternalLink size={16} aria-hidden="true" /> Open share page</Link> : null}
          {shareable ? <CopyLinkButton label="Copy link" copiedMessage="Playlist link copied" path={`/playlists/${initialPlaylist.id}`} /> : null}
          <button className="ui-btn ui-btn-danger-soft ui-btn-lg playlist-delete-button" type="button" disabled={pending} onClick={() => void deletePlaylist()}><Trash2 size={16} aria-hidden="true" /> Delete playlist</button>
        </>}
      />
      <form className="ui-card ui-card-pad playlist-details-card" onSubmit={saveDetails}>
        <div className="ui-card-header">
          <div>
            <h2 className="ui-card-title">Playlist details</h2>
            <p className="ui-card-subtitle">Rename the playlist, describe it, and choose who can see it.</p>
          </div>
        </div>
        <div className="playlist-details-grid">
          <div className="ui-field">
            <label className="ui-label" htmlFor="playlist-name">Name</label>
            <input id="playlist-name" className="ui-input" value={title} onChange={(event) => setTitle(event.currentTarget.value)} maxLength={120} required />
          </div>
          <div className="ui-field">
            <label className="ui-label" htmlFor="playlist-visibility">Visibility</label>
            <SelectField id="playlist-visibility" value={visibility} onValueChange={(value) => setVisibility(value as Visibility)} options={visibilityOptions} />
          </div>
          <div className="ui-field ui-field-wide">
            <label className="ui-label" htmlFor="playlist-description"><span>Description</span><small>{description.length.toLocaleString("en")} / 2,000</small></label>
            <textarea id="playlist-description" className="ui-textarea" value={description} onChange={(event) => setDescription(event.currentTarget.value)} maxLength={2_000} rows={5} placeholder="What is this playlist for?" />
          </div>
        </div>
        <div className="playlist-details-actions">
          <p role="status">{dirty ? "You have unsaved changes." : "All changes are saved."}</p>
          <button className="ui-btn" type="submit" disabled={pending || !dirty}>
            {saving ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Save size={15} aria-hidden="true" />} {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
      <section className="track-section" aria-labelledby="playlist-tracks-heading">
        <SectionHeader id="playlist-tracks-heading" title="Tracks in this playlist" description="Reorder with the arrows or remove a recording. Changes are saved straight away." aside={<Link className="ui-btn ui-btn-ghost ui-btn-sm" href="/search"><Search size={14} aria-hidden="true" /> Find recordings</Link>} />
        {tracks.length ? <TrackList label={`${saved.title} tracks`}>
          {tracks.slice(pageOffset, pageOffset + tracksPerPage).map(({ track }, pageIndex) => { const index = pageOffset + pageIndex; return <li key={track.id}>
            <TrackCard track={track} position={index + 1} meta={<div className="playlist-track-controls">
              <button className="ui-icon-btn" type="button" aria-label={`Move ${track.title} up`} title="Move up" disabled={pending || index === 0} onClick={() => void reorder(index, index - 1)}><ArrowUp size={15} aria-hidden="true" /></button>
              <button className="ui-icon-btn" type="button" aria-label={`Move ${track.title} down`} title="Move down" disabled={pending || index === tracks.length - 1} onClick={() => void reorder(index, index + 1)}><ArrowDown size={15} aria-hidden="true" /></button>
              <button className="ui-icon-btn" type="button" aria-label={`Remove ${track.title} from this playlist`} title="Remove from playlist" disabled={pending} onClick={() => void removeTrack(track)}><X size={15} aria-hidden="true" /></button>
            </div>} />
          </li>; })}
        </TrackList> : <div className="ui-empty library-empty-card"><span className="ui-empty-icon"><Music2 size={24} aria-hidden="true" /></span><h3>This playlist is empty.</h3><p>Browse published recordings, then choose “Add to playlist…” from a track’s menu.</p><Link className="ui-btn" href="/search"><Search size={15} aria-hidden="true" /> Find recordings</Link></div>}
        <PaginationButtons page={currentTrackPage} pages={trackPages} label={`${saved.title} tracks`} total={tracks.length} noun={["recording", "recordings"]} onPageChange={(next) => { setTrackPage(next); document.getElementById("playlist-tracks-heading")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} />
      </section>
    </>
  );
}
