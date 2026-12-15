import {
  Check,
  Download,
  Heart,
  ListPlus,
  Loader2,
  Minus,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { downloadTrackToDevice } from "../services/downloads";
import { notify } from "../services/api";
import { formatTime } from "../data/tracks";
import { usePlayer } from "../stores/player";
import { meaningfulLibraryAlbum, meaningfulLibraryReciter } from "../lib/libraryPresentation";
import type { LibrarySort } from "../lib/libraryPresentation";
import type { Track } from "../types";
import { Artwork } from "./Artwork";
import { TrackContextMenu } from "./TrackContextMenu";
import { HintTooltip } from "./ui/tooltip";

/** Modifier-click selection routing shared by cards and rows.
 *  Ctrl/Cmd+click toggles a track; Shift+click extends a range from the
 *  anchor across the given visible order. Returns true when handled so the
 *  caller can stop the default (play / open) behaviour. */
function selectionModifiedClick(
  e: {
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
    preventDefault: () => void;
    stopPropagation: () => void;
  },
  orderedIds: string[],
  trackId: string,
  actions: {
    toggleSelect: (id: string) => void;
    selectRangeTo: (ids: string[], id: string) => void;
  },
) {
  if (e.shiftKey) {
    e.preventDefault();
    e.stopPropagation();
    window.getSelection?.()?.removeAllRanges();
    actions.selectRangeTo(orderedIds, trackId);
    return true;
  }
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault();
    e.stopPropagation();
    window.getSelection?.()?.removeAllRanges();
    actions.toggleSelect(trackId);
    return true;
  }
  return false;
}

/** Round check chip used to toggle multi-selection on cards. */
function SelectCheck({
  selected,
  onToggle,
  label,
}: {
  selected: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      className={`select-check ${selected ? "is-on" : ""}`}
      role="checkbox"
      aria-checked={selected}
      aria-label={label}
      onKeyDownCapture={(e) => {
        if (e.key === " " || e.key === "Enter") e.stopPropagation();
      }}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
    >
      <Check size={12} strokeWidth={3.5} />
    </button>
  );
}

export function SourceBadge({ track }: { track: Track }) {
  if (track.source === "download")
    return <span className="source-badge source-downloaded">Downloaded</span>;
  if (track.source === "online") return <span className="source-badge">Online</span>;
  return <span className="source-badge source-local">Local</span>;
}

export function DownloadButton({
  track,
  small = false,
}: {
  track: Track;
  small?: boolean;
}) {
  const downloaded = usePlayer((s) =>
    track.slug ? Boolean(s.downloads[track.slug]) : false,
  );
  const downloading = usePlayer((s) =>
    track.slug ? s.downloadingSlugs.includes(track.slug) : false,
  );
  if (track.source !== "online" || !(track.offlineAllowed || track.downloadAllowed))
    return null;
  return (
    <HintTooltip
      label={
        downloaded
          ? "Downloaded — available offline"
          : "Download for offline listening"
      }
      side="top"
    >
      <button
        className={`tool-btn ${downloaded ? "is-favorite" : ""}`}
        style={small ? { width: 28, height: 28, flex: "0 0 28px" } : undefined}
        aria-label={
          downloaded
            ? "Downloaded for offline listening"
            : `Download ${track.title} for offline listening`
        }
        disabled={downloading || downloaded}
        onClick={(e) => {
          e.stopPropagation();
          void downloadTrackToDevice(track);
        }}
      >
        {downloading ? (
          <Loader2 size={14} className="spin" />
        ) : downloaded ? (
          <Check size={14} />
        ) : (
          <Download size={14} />
        )}
      </button>
    </HintTooltip>
  );
}

export function TrackCard({ track, order, onOpenDetails, allowRemoveFromLibrary = true, librarySort }: { track: Track; order?: string[]; onOpenDetails?: () => void; allowRemoveFromLibrary?: boolean; librarySort?: LibrarySort }) {
  const play = usePlayer((s) => s.play);
  const fav = usePlayer((s) => s.favorites.includes(track.id));
  const toggleFavorite = usePlayer((s) => s.toggleFavorite);
  const isSelected = usePlayer((s) => s.selection.includes(track.id));
  const toggleSelect = usePlayer((s) => s.toggleSelect);
  const selectRangeTo = usePlayer((s) => s.selectRangeTo);
  const removeTracksFromLibrary = usePlayer((s) => s.removeTracksFromLibrary);
  const ids = order && order.length ? order : [track.id];
  return (
    <TrackContextMenu track={track} selectAllIds={order} allowRemoveFromLibrary={allowRemoveFromLibrary}>
      <article
        className={`card-tile group ${isSelected ? "is-selected" : ""}`}
        style={{ cursor: "default" }}
        onMouseDownCapture={(e) => {
          if (e.shiftKey || e.ctrlKey || e.metaKey) {
            e.preventDefault();
            window.getSelection?.()?.removeAllRanges();
          }
        }}
        onClickCapture={(e) => {
          selectionModifiedClick(e, ids, track.id, { toggleSelect, selectRangeTo });
        }}
      >
        <SelectCheck
          selected={isSelected}
          onToggle={() => toggleSelect(track.id)}
          label={isSelected ? `Deselect ${track.title}` : `Select ${track.title}`}
        />
        <button
          className="card-art"
          onClick={(e) => {
            e.stopPropagation();
            play(track.id);
          }}
          aria-label={`Play ${track.title}`}
          style={{ border: 0, padding: 0, background: "transparent" }}
        >
          <Artwork track={track} />
          <span className="card-cover-play">
            <span>
              <Play size={18} fill="currentColor" />
            </span>
          </span>
        </button>
        <div className="card-body">
          <div className="card-title">
            {onOpenDetails ? (
              <button type="button" className="card-detail-link" title={`Open ${track.title}`} onClick={(event) => { event.stopPropagation(); onOpenDetails(); }}>
                {track.title}
              </button>
            ) : (
              <strong className="card-track-title" title={track.title} dir="auto">
                {track.title}
              </strong>
            )}
            <div className="card-track-actions" style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
              <button
                className={`tool-btn ${fav ? "is-favorite" : ""}`}
                style={{ width: 26, height: 26, flex: "0 0 26px" }}
                aria-label={fav ? "Remove from favorites" : "Add to favorites"}
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavorite(track.id);
                }}
              >
                <Heart size={13} fill={fav ? "currentColor" : "none"} />
              </button>
              {allowRemoveFromLibrary && track.source !== "online" && <HintTooltip label="Remove from library" side="top">
                <button
                  className="tool-btn row-delete-btn"
                  style={{ width: 26, height: 26, flex: "0 0 26px" }}
                  aria-label={`Remove ${track.title} from library`}
                  onClick={(e) => {
                    e.stopPropagation();
                    const removed = removeTracksFromLibrary([track.id]);
                    if (removed > 0) {
                      notify(`Removed “${track.title}” from your library`);
                    }
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </HintTooltip>}
            </div>
          </div>
          <div className={`card-sub ${librarySort === "album" ? (meaningfulLibraryAlbum(track.album) ? "" : "card-sub--fallback") : (meaningfulLibraryReciter(track.reciter) ? "" : "card-sub--fallback")}`}>{librarySort === "album" ? track.album : track.reciter}</div>
          <div className="card-meta-row">
            <SourceBadge track={track} />
            <span className="card-library-duration">{formatTime(track.duration)}</span>
            <DownloadButton track={track} small />
            {onOpenDetails ? <button type="button" className="card-view-details" onClick={(event) => { event.stopPropagation(); onOpenDetails(); }} aria-label={`View details for ${track.title}`}>Details <span aria-hidden="true">↗</span></button> : <span className="card-open-link" aria-hidden="true" />}
          </div>
        </div>
      </article>
    </TrackContextMenu>
  );
}

export function TrackList({
  items,
  onAdd,
  onRemove,
  allowRemoveFromLibrary = true,
  playbackContext,
  librarySort,
}: {
  items: Track[];
  librarySort?: LibrarySort;
  playbackContext?: readonly string[];
  onAdd?: (track: Track) => void;
  onRemove?: (track: Track) => void;
  allowRemoveFromLibrary?: boolean;
}) {
  const currentId = usePlayer((s) => s.currentId);
  const play = usePlayer((s) => s.play);
  const enqueue = usePlayer((s) => s.enqueue);
  const favorites = usePlayer((s) => s.favorites);
  const toggleFavorite = usePlayer((s) => s.toggleFavorite);
  const setPage = usePlayer((s) => s.setPage);
  const setPageIntent = usePlayer((s) => s.setPageIntent);
  const removeTracksFromLibrary = usePlayer((s) => s.removeTracksFromLibrary);
  const selection = usePlayer((s) => s.selection);
  const toggleSelect = usePlayer((s) => s.toggleSelect);
  const selectRangeTo = usePlayer((s) => s.selectRangeTo);
  const selectAllIds = usePlayer((s) => s.selectAllIds);
  const clearSelection = usePlayer((s) => s.clearSelection);
  const ids = items.map((t) => t.id);
  const selectedCount = items.reduce(
    (n, t) => (selection.includes(t.id) ? n + 1 : n),
    0,
  );
  const allSelected = ids.length > 0 && selectedCount === ids.length;
  const someSelected = selectedCount > 0 && !allSelected;

  return (
    <div
      className="list track-table-enhanced"
      data-selectable-track-ids={ids.join(",")}
    >
      <div className="list-head list-head-enhanced">
        <span className="col-check">
          <button
            type="button"
            className={`table-checkbox ${allSelected ? "is-checked" : someSelected ? "is-indeterminate" : ""}`}
            role="checkbox"
            aria-checked={allSelected ? true : someSelected ? "mixed" : false}
            aria-label={
              allSelected ? "Clear selection" : `Select all ${ids.length} tracks`
            }
            title={
              allSelected
                ? "Clear selection"
                : `Select all ${ids.length} tracks (Ctrl+A)`
            }
            onKeyDownCapture={(e) => {
              if (e.key === " " || e.key === "Enter") e.stopPropagation();
            }}
            onClick={() => {
              if (allSelected) {
                clearSelection();
              } else {
                selectAllIds(ids);
                if (ids.length > 0) {
                  notify(`Selected all ${ids.length} recordings`);
                }
              }
            }}
          >
            {allSelected ? (
              <Check size={12} strokeWidth={3.5} />
            ) : someSelected ? (
              <Minus size={12} strokeWidth={3.5} />
            ) : null}
          </button>
        </span>
        <span className="col-num">#</span>
        <span className="col-title">Title</span>
        <span className="col-reciter">Reciter</span>
        <span className="col-album">Album</span>
        <span className="col-category">Category</span>
        <span className="col-duration">Duration</span>
        <span className="col-actions">Actions</span>
      </div>
      {items.map((track, index) => {
        const missing = track.fileMissing === true;
        const isFav = favorites.includes(track.id);
        const hint = missing
          ? "Not in your library anymore — re-add its folder to play it."
          : `Play ${track.title}`;
        const attemptPlay = () => {
          if (missing) {
            notify(hint);
            return;
          }
          play(track.id, playbackContext);
        };
        const rowSelected = selection.includes(track.id);
        const categoryLabel =
          track.genre ||
          track.recordingType ||
          (track.source === "download"
            ? "Downloaded"
            : track.source === "online"
              ? "Online"
              : "Nasheed");

        return (
          <TrackContextMenu key={track.id} track={track} selectAllIds={ids} playbackContext={playbackContext} allowRemoveFromLibrary={allowRemoveFromLibrary}>
            <div
              className={`list-row list-row-enhanced ${currentId === track.id ? "row-current" : ""} ${missing ? "row-missing" : ""} ${rowSelected ? "is-selected" : ""}`}
              role="button"
              tabIndex={0}
              title={hint}
              onMouseDownCapture={(e) => {
                if (e.shiftKey || e.ctrlKey || e.metaKey) {
                  e.preventDefault();
                  window.getSelection?.()?.removeAllRanges();
                }
              }}
              onClickCapture={(e) => {
                selectionModifiedClick(e, ids, track.id, {
                  toggleSelect,
                  selectRangeTo,
                });
              }}
              onClick={attemptPlay}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  attemptPlay();
                }
                if (e.key === "Escape") clearSelection();
              }}
            >
              <span className="col-check" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className={`table-checkbox ${rowSelected ? "is-checked" : ""}`}
                  role="checkbox"
                  aria-checked={rowSelected}
                  aria-label={
                    rowSelected ? `Deselect ${track.title}` : `Select ${track.title}`
                  }
                  onKeyDownCapture={(e) => {
                    if (e.key === " " || e.key === "Enter") e.stopPropagation();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (e.shiftKey) {
                      window.getSelection?.()?.removeAllRanges();
                      selectRangeTo(ids, track.id);
                    } else {
                      toggleSelect(track.id);
                    }
                  }}
                >
                  {rowSelected ? <Check size={12} strokeWidth={3.5} /> : null}
                </button>
              </span>

              <span className="row-index col-num">
                {currentId === track.id ? (
                  <span className="playing-bars">
                    <i />
                    <i />
                    <i />
                  </span>
                ) : (
                  <span className="row-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                )}
              </span>

              <div className="row-track col-title">
                <div className="mini-art">
                  <Artwork track={track} size="small" />
                </div>
                <div className="meta">
                  <b title={track.title} dir="auto">{track.title}</b>
                  <small>
                    {missing ? (
                      <span className="meta-chip">Not in library</span>
                    ) : (
                      <SourceBadge track={track} />
                    )}
                    {track.year ? <> · {track.year}</> : null}
                    {librarySort === "album" && meaningfulLibraryAlbum(track.album) && <span className="library-sort-detail library-sort-detail--album"> · {track.album}</span>}
                    {librarySort === "reciter" && meaningfulLibraryReciter(track.reciter) && <span className="library-sort-detail library-sort-detail--reciter"> · {track.reciter}</span>}
                    {librarySort === "length" && <span className="library-sort-detail library-sort-detail--duration"> · {formatTime(track.duration)}</span>}
                  </small>
                </div>
              </div>

              <span className="row-reciter col-reciter">
                <button
                  type="button"
                  className="row-link-btn"
                  title={`View all recordings by ${track.reciter}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPageIntent({ kind: "reciter", value: track.reciter });
                    setPage("reciters");
                  }}
                >
                  {track.reciter || "Unknown artist"}
                </button>
              </span>

              <span className="row-album col-album">
                {track.album ? (
                  <button
                    type="button"
                    className="row-link-btn"
                    title={`Open album ${track.album}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPageIntent({ kind: "album", value: track.album });
                      setPage("albums");
                    }}
                  >
                    {track.album}
                  </button>
                ) : (
                  "—"
                )}
              </span>

              <span className="row-category col-category">
                <span className="category-pill">{categoryLabel}</span>
              </span>

              <span className="row-time col-duration">
                {formatTime(track.duration)}
              </span>

              <span
                className="row-actions col-actions"
                onClick={(e) => e.stopPropagation()}
              >
                <HintTooltip
                  label={isFav ? "Remove from favorites" : "Add to favorites"}
                  side="top"
                >
                  <button
                    type="button"
                    className={`tool-btn ${isFav ? "is-favorite" : ""}`}
                    style={{ width: 28, height: 28 }}
                    aria-label={
                      isFav ? "Remove from favorites" : "Add to favorites"
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(track.id);
                    }}
                  >
                    <Heart size={13} fill={isFav ? "currentColor" : "none"} />
                  </button>
                </HintTooltip>

                {!missing && (
                  <HintTooltip label="Add to queue" side="top">
                    <button
                      type="button"
                      className="tool-btn"
                      style={{ width: 28, height: 28 }}
                      aria-label={`Add ${track.title} to queue`}
                      onClick={(e) => {
                        e.stopPropagation();
                        enqueue(track.id);
                        notify(`Added “${track.title}” to queue`);
                      }}
                    >
                      <ListPlus size={14} />
                    </button>
                  </HintTooltip>
                )}

                {!missing && <DownloadButton track={track} small />}

                {onAdd && (
                  <HintTooltip label="Add to this playlist" side="top">
                    <button
                      type="button"
                      className="tool-btn"
                      style={{ width: 28, height: 28 }}
                      aria-label={`Add ${track.title} to this playlist`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onAdd(track);
                      }}
                    >
                      <Plus size={15} />
                    </button>
                  </HintTooltip>
                )}

                {onRemove && (
                  <HintTooltip label="Remove from this playlist" side="top">
                    <button
                      type="button"
                      className="tool-btn"
                      style={{ width: 28, height: 28 }}
                      aria-label={`Remove ${track.title} from this playlist`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemove(track);
                      }}
                    >
                      <X size={15} />
                    </button>
                  </HintTooltip>
                )}

                {!onAdd && !onRemove && allowRemoveFromLibrary && track.source !== "online" && (
                  <HintTooltip label="Remove from library" side="top">
                    <button
                      type="button"
                      className="tool-btn row-delete-btn"
                      style={{ width: 28, height: 28 }}
                      aria-label={`Remove ${track.title} from library`}
                      onClick={(e) => {
                        e.stopPropagation();
                        const count = removeTracksFromLibrary([track.id]);
                        if (count > 0) {
                          notify(`Removed “${track.title}” from your library`);
                        }
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </HintTooltip>
                )}
              </span>
            </div>
          </TrackContextMenu>
        );
      })}
    </div>
  );
}
