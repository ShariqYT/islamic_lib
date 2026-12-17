import { AnimatedNumber } from './AnimatedNumber';
import { useEffect, useMemo, useState } from "react";
import {
  Copy,
  Download,
  Heart,
  ListChecks,
  ListMusic,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { notify } from "../services/api";
import { downloadTrackToDevice } from "../services/downloads";
import { usePlayer } from "../stores/player";
import { removableSelectionIds } from "../lib/library";

/**
 * Floating action bar shown whenever one or more tracks are selected.
 * It is the batch-action surface for the whole app (lists and card grids)
 * and mirrors the batch section of the track context menu.
 */
export function SelectionBar() {
  const selection = usePlayer((s) => s.selection);
  const tracks = usePlayer((s) => s.tracks);
  const page = usePlayer((s) => s.page);
  const favorites = usePlayer((s) => s.favorites);
  const downloads = usePlayer((s) => s.downloads);
  const playlists = usePlayer((s) => s.playlists);
  const clearSelection = usePlayer((s) => s.clearSelection);
  const setFavoriteMany = usePlayer((s) => s.setFavoriteMany);
  const addToPlaylist = usePlayer((s) => s.addToPlaylist);
  const removeTracksFromLibrary = usePlayer((s) => s.removeTracksFromLibrary);
  const [playlistOpen, setPlaylistOpen] = useState(false);

  // Prune ids that no longer resolve to a track (library re-scan removed
  // their folder) so the count and the batch actions never lie.
  useEffect(() => {
    const state = usePlayer.getState();
    const valid = state.selection.filter((id) =>
      state.tracks.some((track) => track.id === id),
    );
    if (valid.length !== state.selection.length) {
      if (valid.length) state.selectAllIds(valid);
      else state.clearSelection();
    }
  }, [tracks, selection]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      // Let open menus / dialogs handle Escape/Delete themselves.
      if (document.querySelector('.track-context-menu, [role="dialog"], [role="menu"]')) {
        return;
      }
      const state = usePlayer.getState();
      if (event.key === "Escape" && state.selection.length) {
        event.preventDefault();
        state.clearSelection();
        return;
      }
      if (event.key === "Delete" && state.selection.length) {
        const removableIds = removableSelectionIds(state.tracks, state.selection, state.page);
        if (!removableIds.length) return;
        event.preventDefault();
        const count = state.removeTracksFromLibrary(removableIds);
        if (count > 0) {
          notify(
            `Removed ${count} ${count === 1 ? "recording" : "recordings"} from your library`,
          );
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const selectedTracks = useMemo(
    () => tracks.filter((track) => selection.includes(track.id)),
    [tracks, selection],
  );

  const orderedIds = tracks
    .filter((track) => selection.includes(track.id))
    .map((track) => track.id);

  const removableIds = removableSelectionIds(tracks, selection, page);
  if (orderedIds.length === 0) return null;

  const allFavorites = orderedIds.length > 0 && orderedIds.every((id) => favorites.includes(id));
  const downloadable = selectedTracks.filter(
    (track) =>
      track.source === "online" &&
      (track.offlineAllowed || track.downloadAllowed) &&
      track.slug &&
      !downloads[track.slug],
  );

  const playSelection = () => {
    if (!orderedIds.length) return;
    usePlayer.getState().play(orderedIds[0]!, orderedIds);
    notify(`Playing ${orderedIds.length} selected recordings`);
  };
  const queueSelection = () => {
    const state = usePlayer.getState();
    let added = 0;
    for (const id of orderedIds) {
      if (!state.queue.includes(id)) added += 1;
      state.enqueue(id);
    }
    notify(added ? `Added ${added} to the queue` : "Selection is already queued");
  };
  const favoriteSelection = () => {
    setFavoriteMany(orderedIds, !allFavorites);
    notify(
      !allFavorites
        ? `Added ${orderedIds.length} to favorites`
        : `Removed ${orderedIds.length} from favorites`,
    );
  };
  const downloadSelection = () => {
    for (const track of downloadable) void downloadTrackToDevice(track);
    notify(
      `Downloading ${downloadable.length} ${downloadable.length === 1 ? "recording" : "recordings"}`,
    );
  };
  const copyTitles = () => {
    const text = selectedTracks.map((track) => `${track.title} — ${track.reciter}`).join("\n");
    void navigator.clipboard?.writeText(text).then(
      () => notify(`Copied ${selectedTracks.length} titles`),
      () => notify("Could not copy the titles."),
    );
  };
  const addSelectionToPlaylist = (playlistId: string) => {
    for (const id of orderedIds) addToPlaylist(playlistId, id);
    setPlaylistOpen(false);
    notify(`Added ${orderedIds.length} to the playlist`);
  };

  return (
    <div className="selection-bar-wrap" role="toolbar" aria-label={`${orderedIds.length} tracks selected`}>
      {playlistOpen && (
        <>
          <button
            className="selection-bar-backdrop"
            aria-label="Close playlist picker"
            onClick={() => setPlaylistOpen(false)}
          />
          <div className="selection-bar-playlists" role="menu" aria-label="Add selection to playlist">
            <div className="selection-bar-playlists-head">ADD TO PLAYLIST</div>
            {playlists.length === 0 ? (
              <div className="selection-bar-playlists-empty">No playlists yet — create one in the Playlists tab.</div>
            ) : (
              playlists.map((playlist) => (
                <button
                  key={playlist.id}
                  role="menuitem"
                  className="selection-bar-playlist-item"
                  onClick={() => addSelectionToPlaylist(playlist.id)}
                >
                  <ListMusic size={14} /> {playlist.name}
                </button>
              ))
            )}
          </div>
        </>
      )}
      <div className="selection-bar">
        <span className="selection-bar-count">
          <ListChecks size={15} aria-hidden />
          <b><AnimatedNumber value={orderedIds.length}/></b> selected
        </span>
        <span className="selection-bar-divider" aria-hidden />
        <button className="selection-bar-btn" onClick={playSelection} title="Play selection">
          <Play size={15} fill="currentColor" /> Play
        </button>
        <button className="selection-bar-btn" onClick={queueSelection} title="Add selection to queue">
          <Plus size={15} /> Queue
        </button>
        <button className="selection-bar-btn" onClick={favoriteSelection} title={allFavorites ? "Remove selection from favorites" : "Add selection to favorites"}>
          <Heart size={15} fill={allFavorites ? "currentColor" : "none"} />
          {allFavorites ? "Unfavorite" : "Favorite"}
        </button>
        <button className="selection-bar-btn" onClick={() => setPlaylistOpen((open) => !open)} title="Add selection to playlist" aria-expanded={playlistOpen}>
          <ListMusic size={15} /> Playlist
        </button>
        {downloadable.length > 0 && (
          <button className="selection-bar-btn" onClick={downloadSelection} title="Download selection for offline listening">
            <Download size={15} /> Download ({downloadable.length})
          </button>
        )}
        <button className="selection-bar-btn" onClick={copyTitles} title="Copy titles and reciters">
          <Copy size={14} /> Copy
        </button>
        {removableIds.length > 0 && <button
          className="selection-bar-btn selection-bar-danger"
          onClick={() => {
            const count = removeTracksFromLibrary(removableIds);
            if (count > 0) {
              notify(
                `Removed ${count} ${count === 1 ? "recording" : "recordings"} from your library`,
              );
            }
          }}
          title={removableIds.length === orderedIds.length ? "Remove selected recordings from library (Delete)" : `Remove ${removableIds.length} local recordings from library (Delete)`}
        >
          <Trash2 size={14} /> {removableIds.length === orderedIds.length ? "Remove" : `Remove local (${removableIds.length})`}
        </button>}
        <span className="selection-bar-divider" aria-hidden />
        <button className="selection-bar-clear" onClick={clearSelection} title="Clear selection (Esc)" aria-label="Clear selection">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
