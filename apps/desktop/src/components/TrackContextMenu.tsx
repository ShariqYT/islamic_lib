import { useMemo, useRef, useState, type ReactNode } from "react";
import * as ContextMenu from "@radix-ui/react-context-menu";
import {
  ChevronRight,
  Copy,
  Disc3,
  Download,
  ExternalLink,
  FolderOpen,
  Heart,
  Link2,
  ListChecks,
  ListEnd,
  ListMusic,
  ListX,
  Mic2,
  Play,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { absoluteUrl, notify, revealDownloadedFile } from "../services/api";
import { isNativeDesktop } from "../services/adapters";
import { downloadTrackToDevice } from "../services/downloads";
import { usePlayer } from "../stores/player";
import type { Track } from "../types";
import { Artwork } from "./Artwork";
import { AudioTagEditor } from "./AudioTagEditor";

/** Native-feeling, nasheed-only actions shown when a track is right-clicked.
 *  When the right-clicked track is part of a multi-selection (more than one
 *  track selected), the menu switches to batch mode operating on the whole
 *  selection. */
export function TrackContextMenu({
  track,
  children,
  selectAllIds,
  playbackContext,
  allowRemoveFromLibrary = true,
}: {
  track: Track;
  children: ReactNode;
  /** Ids of every visible track, enabling "Select all" in the menu. */
  selectAllIds?: string[];
  playbackContext?: readonly string[];
  allowRemoveFromLibrary?: boolean;
}) {
  const play = usePlayer((state) => state.play);
  const playNext = usePlayer((state) => state.playNext);
  const enqueue = usePlayer((state) => state.enqueue);
  const selection = usePlayer((state) => state.selection);
  const toggleFavorite = usePlayer((state) => state.toggleFavorite);
  const setFavoriteMany = usePlayer((state) => state.setFavoriteMany);
  const clearSelection = usePlayer((state) => state.clearSelection);
  const selectAll = usePlayer((state) => state.selectAllIds);
  const setPage = usePlayer((state) => state.setPage);
  const setPageIntent = usePlayer((state) => state.setPageIntent);
  const playlists = usePlayer((state) => state.playlists);
  const addToPlaylist = usePlayer((state) => state.addToPlaylist);
  const removeTracksFromLibrary = usePlayer((state) => state.removeTracksFromLibrary);
  const favorites = usePlayer((state) => state.favorites);
  const downloads = usePlayer((state) => state.downloads);
  const [editingTags, setEditingTags] = useState(false);
  const [editorSession, setEditorSession] = useState(0);
  const [editorOrigin, setEditorOrigin] = useState<{ left: number; top: number; width: number; height: number }>();
  const triggerRef = useRef<HTMLElement>(null);

  // Resolve against tracks that still exist (a re-scan may have removed some),
  // so batch labels and counts stay truthful.
  const existingTrackIds = usePlayer((state) => state.tracks);
  const resolvedSelection = useMemo(
    () => selection.filter((id) => existingTrackIds.some((item) => item.id === id)),
    [selection, existingTrackIds],
  );

  const selectionSet = new Set(resolvedSelection);
  const batchMode = selectionSet.has(track.id) && resolvedSelection.length > 1;

  const openChange = (open: boolean) => {
    // Right-clicking a track outside the current selection drops it, matching
    // Explorer/Finder conventions, so the menu always acts predictably.
    if (open && !selectionSet.has(track.id) && selection.length > 0) {
      clearSelection();
    }
  };

  // ---- batch mode: everything operates on the current selection ----
  const orderedSelection = () =>
    usePlayer
      .getState()
      .tracks.filter((item) => new Set(usePlayer.getState().selection).has(item.id))
      .map((item) => item.id);

  const playSelection = () => {
    const ids = orderedSelection();
    if (!ids.length) return;
    play(ids[0]!, ids);
    notify(`Playing ${ids.length} selected recordings`);
  };

  const enqueueSelection = () => {
    const state = usePlayer.getState();
    let added = 0;
    for (const id of orderedSelection()) {
      if (!state.queue.includes(id)) added += 1;
      state.enqueue(id);
    }
    notify(added ? `Added ${added} to the queue` : "Selection is already queued");
  };

  const favoriteSelection = () => {
    const ids = orderedSelection();
    const allFav = ids.every((id) => favorites.includes(id));
    setFavoriteMany(ids, !allFav);
    notify(!allFav ? `Added ${ids.length} to favorites` : `Removed ${ids.length} from favorites`);
  };

  const downloadSelection = () => {
    const eligible = selectedTrackList().filter(
      (item) =>
        item.source === "online" &&
        (item.offlineAllowed || item.downloadAllowed) &&
        item.slug &&
        !downloads[item.slug],
    );
    if (!eligible.length) {
      notify("Nothing in the selection can be downloaded");
      return;
    }
    for (const item of eligible) void downloadTrackToDevice(item);
    notify(`Downloading ${eligible.length} ${eligible.length === 1 ? "recording" : "recordings"}`);
  };

  const selectedTrackList = () =>
    usePlayer.getState().tracks.filter((item) => selection.includes(item.id));

  const selectionDownloadCount = batchMode
    ? selectedTrackList().filter(
        (item) =>
          item.source === "online" &&
          (item.offlineAllowed || item.downloadAllowed) &&
          item.slug &&
          !downloads[item.slug],
      ).length
    : 0;

  const selectionAllFavorite = batchMode && resolvedSelection.length > 0
    ? resolvedSelection.every((id) => favorites.includes(id))
    : false;

  const copySelectionTitles = () => {
    const text = selectedTrackList()
      .map((item) => `${item.title} — ${item.reciter}`)
      .join("\n");
    void navigator.clipboard?.writeText(text).then(
      () => notify(`Copied ${text.split("\n").length} titles`),
      () => notify("Could not copy the titles."),
    );
  };

  // ---- single-track helpers ----
  const isFavorite = usePlayer((state) => state.favorites.includes(track.id));

  const copyTitle = () => {
    void navigator.clipboard?.writeText(`${track.title} — ${track.reciter}`).then(
      () => notify("Title copied."),
      () => notify("Could not copy the title."),
    );
  };

  const revealInFolder = () => {
    if (!isNativeDesktop) return;
    if (track.path) {
      void import("@tauri-apps/api/core").then(({ invoke }) =>
        invoke("reveal_file", { path: track.path }).catch(() => notify("Could not reveal the file.")),
      );
      return;
    }
    if (track.source === "download") {
      const downloads = usePlayer.getState().downloads;
      const entry = track.slug ? downloads[track.slug] : undefined;
      if (entry?.path) {
        void revealDownloadedFile(entry.path).catch(() => notify("Could not reveal the file."));
      }
    }
  };

  const canReveal =
    isNativeDesktop &&
    (Boolean(track.path) ||
      (track.source === "download" && Boolean(downloads[track.slug ?? ""]?.path)));

  const addSelectionToPlaylist = (playlistId: string) => {
    for (const id of orderedSelection()) addToPlaylist(playlistId, id);
    notify(`Added ${resolvedSelection.length} to the playlist`);
  };

  return (
    <><ContextMenu.Root onOpenChange={openChange}>
      <ContextMenu.Trigger asChild ref={triggerRef}>{children}</ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Content
          className="track-context-menu"
          collisionPadding={10}
        >
          {batchMode ? (
            <>
              <div className="track-context-header track-context-header--selection">
                <span className="track-context-selection-icon" aria-hidden="true"><ListChecks size={18} /></span>
                <div className="track-context-header-copy">
                  <span className="track-context-heading">Selection</span>
                  <strong>{resolvedSelection.length} recordings selected</strong>
                </div>
              </div>
              <ContextMenu.Item className="track-context-item" onSelect={playSelection}>
                <Play size={14} /> Play selection
              </ContextMenu.Item>
              <ContextMenu.Item className="track-context-item" onSelect={enqueueSelection}>
                <Plus size={15} /> Add selection to queue
              </ContextMenu.Item>
              {selectionDownloadCount > 0 && (
                <ContextMenu.Item className="track-context-item" onSelect={downloadSelection}>
                  <Download size={15} /> Download selection ({selectionDownloadCount})
                </ContextMenu.Item>
              )}
              <ContextMenu.Item className="track-context-item" onSelect={favoriteSelection}>
                <Heart size={14} fill={selectionAllFavorite ? "currentColor" : "none"} />
                {selectionAllFavorite ? "Remove selection from favorites" : "Add selection to favorites"}
              </ContextMenu.Item>
              <ContextMenu.Item className="track-context-item" onSelect={copySelectionTitles}>
                <Copy size={14} /> Copy titles
              </ContextMenu.Item>
              <ContextMenu.Separator className="track-context-separator" />
              <ContextMenu.Sub>
                <ContextMenu.SubTrigger className="track-context-item track-context-subtrigger">
                  <ListMusic size={15} /> <span>Add selection to playlist</span>
                  <ChevronRight className="track-context-chevron" size={14} />
                </ContextMenu.SubTrigger>
                <ContextMenu.Portal>
                  <ContextMenu.SubContent
                    className="track-context-menu track-context-submenu"
                    sideOffset={5}
                    collisionPadding={10}
                  >
                    {playlists.length ? (
                      playlists.map((playlist) => (
                        <ContextMenu.Item
                          key={playlist.id}
                          className="track-context-item"
                          onSelect={() => addSelectionToPlaylist(playlist.id)}
                        >
                          <ListMusic size={14} /> {playlist.name}
                        </ContextMenu.Item>
                      ))
                    ) : (
                      <ContextMenu.Item className="track-context-item" disabled>
                        No playlists yet
                      </ContextMenu.Item>
                    )}
                  </ContextMenu.SubContent>
                </ContextMenu.Portal>
              </ContextMenu.Sub>
              <ContextMenu.Separator className="track-context-separator" />
              {selectAllIds && (
                <ContextMenu.Item className="track-context-item" onSelect={() => selectAll(selectAllIds)}>
                  <ListChecks size={15} /> Select all ({selectAllIds.length})
                </ContextMenu.Item>
              )}
              <ContextMenu.Item className="track-context-item" onSelect={clearSelection}>
                <ListX size={15} /> Clear selection
              </ContextMenu.Item>
              {allowRemoveFromLibrary && selectedTrackList().every((item) => item.source !== "online") && <>
              <ContextMenu.Separator className="track-context-separator" />
              <ContextMenu.Item
                className="track-context-item track-context-danger"
                onSelect={() => {
                  const ids = orderedSelection();
                  const count = removeTracksFromLibrary(ids);
                  if (count > 0) {
                    notify(`Removed ${count} ${count === 1 ? "recording" : "recordings"} from your library`);
                  }
                }}
              >
                <Trash2 size={14} /> Remove selection from library ({resolvedSelection.length})
              </ContextMenu.Item>
              </>}
            </>
          ) : (
            <>
              <div className="track-context-header">
                <Artwork track={track} size="small" className="track-context-art" />
                <div className="track-context-header-copy">
                  <span className="track-context-heading">Recording</span>
                  <strong title={track.title}>{track.title}</strong>
                  <span className="track-context-reciter" title={track.reciter}>{track.reciter}</span>
                </div>
              </div>
              <ContextMenu.Item
                className="track-context-item"
                onSelect={() => play(track.id, playbackContext)}
              >
                <Play size={14} /> Play now
              </ContextMenu.Item>
              <ContextMenu.Item
                className="track-context-item"
                onSelect={() => playNext(track.id)}
              >
                <ListEnd size={15} /> Play next
              </ContextMenu.Item>
              <ContextMenu.Item
                className="track-context-item"
                onSelect={() => enqueue(track.id)}
              >
                <Plus size={15} /> Add to queue
              </ContextMenu.Item>
              {track.source === "online" && track.slug && (
                <>
                  <ContextMenu.Item
                    className="track-context-item"
                    onSelect={() => {
                      setPage("online");
                      window.dispatchEvent(new CustomEvent("nl-open-track", { detail: track.slug }));
                    }}
                  >
                    <ExternalLink size={15} /> View online details
                  </ContextMenu.Item>
                  {(track.offlineAllowed || track.downloadAllowed) && (
                    <ContextMenu.Item
                      className="track-context-item"
                      onSelect={() => void downloadTrackToDevice(track)}
                    >
                      <Download size={15} /> Download for offline listening
                    </ContextMenu.Item>
                  )}
                  <ContextMenu.Item
                    className="track-context-item"
                    onSelect={() => {
                      const link = absoluteUrl(`/tracks/${track.slug}`) ?? "";
                      void navigator.clipboard?.writeText(link).then(
                        () => notify("Track link copied."),
                        () => notify("Could not copy the link."),
                      );
                    }}
                  >
                    <Link2 size={15} /> Copy website link
                  </ContextMenu.Item>
                </>
              )}
              <ContextMenu.Separator className="track-context-separator" />
              <ContextMenu.Item
                className="track-context-item"
                onSelect={() => {
                  setPage("albums");
                  setPageIntent({ kind: "album", value: track.album });
                }}
              >
                <Disc3 size={15} /> Go to album
              </ContextMenu.Item>
              <ContextMenu.Item
                className="track-context-item"
                onSelect={() => {
                  setPage("reciters");
                  setPageIntent({ kind: "reciter", value: track.reciter });
                }}
              >
                <Mic2 size={15} /> Go to reciter
              </ContextMenu.Item>
              <ContextMenu.Item
                className="track-context-item"
                onSelect={() => toggleFavorite(track.id)}
              >
                <Heart size={14} fill={isFavorite ? "currentColor" : "none"} />
                {isFavorite ? "Remove from favorites" : "Add to favorites"}
              </ContextMenu.Item>
              <ContextMenu.Item className="track-context-item" onSelect={copyTitle}>
                <Copy size={14} /> Copy title and reciter
              </ContextMenu.Item>
              {isNativeDesktop && track.source !== "online" && track.source !== "download" && track.path && /\.(mp3|flac|m4a|ogg|opus|wav)$/i.test(track.path) && (
                <ContextMenu.Item className="track-context-item" onSelect={(event) => { const rect = (event.currentTarget as HTMLElement | null)?.getBoundingClientRect(); setEditorOrigin(rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : undefined); setEditorSession((value) => value + 1); setEditingTags(true); }}><Pencil size={14} /> Edit tags and artwork…</ContextMenu.Item>
              )}
              {canReveal && (
                <ContextMenu.Item className="track-context-item" onSelect={revealInFolder}>
                  <FolderOpen size={15} /> Reveal in folder
                </ContextMenu.Item>
              )}
              <ContextMenu.Separator className="track-context-separator" />
              <ContextMenu.Sub>
                <ContextMenu.SubTrigger className="track-context-item track-context-subtrigger">
                  <ListMusic size={15} /> <span>Add to playlist</span>
                  <ChevronRight className="track-context-chevron" size={14} />
                </ContextMenu.SubTrigger>
                <ContextMenu.Portal>
                  <ContextMenu.SubContent
                    className="track-context-menu track-context-submenu"
                    sideOffset={5}
                    collisionPadding={10}
                  >
                    {playlists.length ? (
                      playlists.map((playlist) => (
                        <ContextMenu.Item
                          key={playlist.id}
                          className="track-context-item"
                          onSelect={() => addToPlaylist(playlist.id, track.id)}
                        >
                          <ListMusic size={14} /> {playlist.name}
                        </ContextMenu.Item>
                      ))
                    ) : (
                      <ContextMenu.Item className="track-context-item" disabled>
                        No playlists yet
                      </ContextMenu.Item>
                    )}
                  </ContextMenu.SubContent>
                </ContextMenu.Portal>
              </ContextMenu.Sub>
              {selectAllIds && (
                <ContextMenu.Item className="track-context-item" onSelect={() => selectAll(selectAllIds)}>
                  <ListChecks size={15} /> Select all ({selectAllIds.length})
                </ContextMenu.Item>
              )}
              {resolvedSelection.length > 0 && (
                <ContextMenu.Item className="track-context-item" onSelect={clearSelection}>
                  <ListX size={15} /> Clear selection ({resolvedSelection.length})
                </ContextMenu.Item>
              )}
              {allowRemoveFromLibrary && track.source !== "online" && <>
              <ContextMenu.Separator className="track-context-separator" />
              <ContextMenu.Item
                className="track-context-item track-context-danger"
                onSelect={() => {
                  const count = removeTracksFromLibrary([track.id]);
                  if (count > 0) {
                    notify(`Removed “${track.title}” from your library`);
                  }
                }}
              >
                <Trash2 size={14} /> Remove from library
              </ContextMenu.Item>
              </>}
            </>
          )}
        </ContextMenu.Content>
      </ContextMenu.Portal>
    </ContextMenu.Root>{editorSession > 0 && <AudioTagEditor key={editorSession} open={editingTags} sourceRect={editorOrigin} returnFocus={() => triggerRef.current?.focus()} track={track} onClose={() => setEditingTags(false)} />}</>
  );
}
