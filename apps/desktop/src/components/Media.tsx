import { Check, Download, Heart, Loader2, Minus, Play, Plus, X } from "lucide-react";
import { downloadTrackToDevice } from "../services/downloads";
import { notify } from "../services/api";
import { formatTime } from "../data/tracks";
import { usePlayer } from "../stores/player";
import type { Track } from "../types";
import { Artwork } from "./Artwork";
import { TrackContextMenu } from "./TrackContextMenu";
import { HintTooltip } from "./ui/tooltip";

/** Modifier-click selection routing shared by cards and rows.
 *  Ctrl/Cmd+click toggles a track; Shift+click extends a range from the
 *  anchor across the given visible order. Returns true when handled so the
 *  caller can stop the default (play / open) behaviour. */
function selectionModifiedClick(
  e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; preventDefault: () => void; stopPropagation: () => void },
  orderedIds: string[],
  trackId: string,
  actions: { toggleSelect: (id: string) => void; selectRangeTo: (ids: string[], id: string) => void },
) {
  if (e.shiftKey) {
    e.preventDefault();
    e.stopPropagation();
    actions.selectRangeTo(orderedIds, trackId);
    return true;
  }
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault();
    e.stopPropagation();
    actions.toggleSelect(trackId);
    return true;
  }
  return false;
}

/** Round check chip used to toggle multi-selection on cards and rows. */
function SelectCheck({ selected, onToggle, label }: { selected: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      className={`select-check ${selected ? "is-on" : ""}`}
      role="checkbox"
      aria-checked={selected}
      aria-label={label}
      onKeyDownCapture={(e) => {
        // keep the app-wide Space = play/pause shortcut from firing while focused here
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
  if (track.source === "download") return <span className="source-badge source-downloaded">Downloaded</span>;
  if (track.source === "online") return <span className="source-badge">Online</span>;
  return null;
}

export function DownloadButton({ track, small = false }: { track: Track; small?: boolean }) {
  const downloaded = usePlayer((s) => (track.slug ? Boolean(s.downloads[track.slug]) : false));
  const downloading = usePlayer((s) => (track.slug ? s.downloadingSlugs.includes(track.slug) : false));
  if (track.source !== "online" || !(track.offlineAllowed || track.downloadAllowed)) return null;
  return (
    <HintTooltip
      label={downloaded ? "Downloaded — available offline" : "Download for offline listening"}
      side="top"
    >
      <button
        className={`tool-btn ${downloaded ? "is-favorite" : ""}`}
        style={small ? { width: 28, height: 28, flex: "0 0 28px" } : undefined}
        aria-label={downloaded ? "Downloaded for offline listening" : `Download ${track.title} for offline listening`}
        disabled={downloading || downloaded}
        onClick={(e) => {
          e.stopPropagation();
          void downloadTrackToDevice(track);
        }}
      >
        {downloading ? <Loader2 size={14} className="spin" /> : downloaded ? <Check size={14} /> : <Download size={14} />}
      </button>
    </HintTooltip>
  );
}

export function TrackCard({ track, order }: { track: Track; order?: string[] }) {
  const play = usePlayer((s) => s.play);
  const fav = usePlayer((s) => s.favorites.includes(track.id));
  const toggleFavorite = usePlayer((s) => s.toggleFavorite);
  const isSelected = usePlayer((s) => s.selection.includes(track.id));
  const toggleSelect = usePlayer((s) => s.toggleSelect);
  const selectRangeTo = usePlayer((s) => s.selectRangeTo);
  const ids = order && order.length ? order : [track.id];
  return (
    <TrackContextMenu track={track} selectAllIds={order}>
      <article
        className={`card-tile group ${isSelected ? "is-selected" : ""}`}
        style={{ cursor: "default" }}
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
          onClick={(e) => { e.stopPropagation(); play(track.id); }}
          aria-label={`Play ${track.title}`}
          style={{ border: 0, padding: 0, background: "transparent" }}
        >
          <Artwork track={track} />
          <span className="card-cover-play">
            <span><Play size={18} fill="currentColor" /></span>
          </span>
        </button>
        <div className="card-body">
          <div className="card-title">
            <strong title={track.title} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{track.title}</strong>
            <button
              className={`tool-btn ${fav ? "is-favorite" : ""}`}
              style={{ width: 28, height: 28, flex: "0 0 28px" }}
              aria-label={fav ? "Remove from favorites" : "Add to favorites"}
              onClick={(e) => { e.stopPropagation(); toggleFavorite(track.id); }}
            >
              <Heart size={14} fill={fav ? "currentColor" : "none"} />
            </button>
          </div>
          <div className="card-sub">{track.reciter}</div>
          <div className="card-meta-row">
            <SourceBadge track={track} />
            <DownloadButton track={track} small />
            <span className="card-open-link" aria-hidden="true" />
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
}: {
  items: Track[];
  onAdd?: (track: Track) => void;
  onRemove?: (track: Track) => void;
}) {
  const currentId = usePlayer((s) => s.currentId);
  const play = usePlayer((s) => s.play);
  const selection = usePlayer((s) => s.selection);
  const toggleSelect = usePlayer((s) => s.toggleSelect);
  const selectRangeTo = usePlayer((s) => s.selectRangeTo);
  const selectAllIds = usePlayer((s) => s.selectAllIds);
  const clearSelection = usePlayer((s) => s.clearSelection);
  const ids = items.map((t) => t.id);
  const selectedCount = items.reduce((n, t) => (selection.includes(t.id) ? n + 1 : n), 0);
  const allSelected = ids.length > 0 && selectedCount === ids.length;
  const someSelected = selectedCount > 0 && !allSelected;
  return (
    <div className="list">
      <div className="list-head">
        <button
          type="button"
          className="select-all-toggle"
          aria-label={allSelected ? "Clear selection" : `Select all ${ids.length} tracks`}
          aria-pressed={allSelected}
          title={allSelected ? "Clear selection" : `Select all ${ids.length} tracks`}
          onKeyDownCapture={(e) => {
            if (e.key === " " || e.key === "Enter") e.stopPropagation();
          }}
          onClick={() => (allSelected ? clearSelection() : selectAllIds(ids))}
        >
          {allSelected ? (
            <Check size={13} strokeWidth={3.5} />
          ) : someSelected ? (
            <Minus size={13} strokeWidth={3.5} />
          ) : (
            <span className="select-all-hash">#</span>
          )}
        </button>
        <span>Title</span>
        <span>Album</span>
        <span>Year</span>
        <span>Length</span>
        <span />
      </div>
      {items.map((track, index) => {
        const missing = track.fileMissing === true;
        const hint = missing
          ? "Not in your library anymore — re-add its folder to play it."
          : `Play ${track.title}`;
        const attemptPlay = () => {
          if (missing) {
            notify(hint);
            return;
          }
          play(track.id);
        };
        const rowSelected = selection.includes(track.id);
        return (
        <TrackContextMenu key={track.id} track={track} selectAllIds={ids}>
          <div
            className={`list-row ${currentId === track.id ? "row-current" : ""} ${missing ? "row-missing" : ""} ${rowSelected ? "is-selected" : ""}`}
            role="button"
            tabIndex={0}
            title={hint}
            onClickCapture={(e) => {
              selectionModifiedClick(e, ids, track.id, { toggleSelect, selectRangeTo });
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
            <span className="row-index">
              <button
                className={`row-check ${rowSelected ? "is-on" : ""}`}
                aria-pressed={rowSelected}
                aria-label={rowSelected ? `Deselect ${track.title}` : `Select ${track.title}`}
                onKeyDownCapture={(e) => {
                  if (e.key === " " || e.key === "Enter") e.stopPropagation();
                }}
                onClick={(e) => { e.stopPropagation(); toggleSelect(track.id); }}
              >
                {rowSelected ? (
                  <Check size={13} strokeWidth={3.5} />
                ) : currentId === track.id ? (
                  <span className="playing-bars"><i /><i /><i /></span>
                ) : (
                  <span className="row-number">{String(index + 1).padStart(2, "0")}</span>
                )}
              </button>
            </span>
            <div className="row-track">
              <div className="mini-art">
                <Artwork track={track} size="small" />
              </div>
              <div className="meta">
                <b>{track.title}</b>
                <small>
                  {track.reciter}
                  {missing ? (
                    <> · <span className="meta-chip">Not in library</span></>
                  ) : (
                    <> · <SourceBadge track={track} /></>
                  )}
                </small>
              </div>
            </div>
            <span className="row-album">{track.album}</span>
            <span className="row-year">{track.year ?? "—"}</span>
            <span className="row-time">{formatTime(track.duration)}</span>
            <span className="row-actions">
              {!missing && <DownloadButton track={track} small />}
              {onAdd && (
                <HintTooltip label="Add to this playlist" side="top">
                  <button
                    className="tool-btn"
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
                    className="tool-btn"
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
            </span>
          </div>
        </TrackContextMenu>
        );
      })}
    </div>
  );
}
