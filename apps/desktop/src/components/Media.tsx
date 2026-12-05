import { useState } from "react";
import { Heart, MoreHorizontal, Play, Plus, X } from "lucide-react";
import { formatTime } from "../data/tracks";
import { usePlayer } from "../stores/player";
import type { Track } from "../types";
import { Artwork } from "./Artwork";
import { TrackContextMenu } from "./TrackContextMenu";

export function TrackCard({ track }: { track: Track }) {
  const play = usePlayer((s) => s.play);
  const fav = usePlayer((s) => s.favorites.includes(track.id));
  const toggleFavorite = usePlayer((s) => s.toggleFavorite);
  return (
    <TrackContextMenu track={track}>
      <article className="track-card group">
        <button
          className="card-cover"
          onClick={() => play(track.id)}
          aria-label={`Play ${track.title}`}
        >
          <Artwork track={track} />
          <span className="cover-play">
            <Play size={18} fill="currentColor" />
          </span>
        </button>
        <div className="card-copy">
          <div className="card-title-line">
            <strong title={track.title}>{track.title}</strong>
            <button
              className={`icon-button favorite-button ${fav ? "is-favorite" : ""}`}
              aria-label={fav ? "Remove from favorites" : "Add to favorites"}
              onClick={() => toggleFavorite(track.id)}
            >
              <Heart size={15} fill={fav ? "currentColor" : "none"} />
            </button>
          </div>
          <span>{track.reciter}</span>
        </div>
      </article>
    </TrackContextMenu>
  );
}

export function TrackTable({
  items,
  selection = false,
  onAdd,
  onRemove,
}: {
  items: Track[];
  selection?: boolean;
  onAdd?: (track: Track) => void;
  onRemove?: (track: Track) => void;
}) {
  const currentId = usePlayer((s) => s.currentId);
  const play = usePlayer((s) => s.play);
  const favs = usePlayer((s) => s.favorites);
  const toggleFavorite = usePlayer((s) => s.toggleFavorite);
  const enqueue = usePlayer((s) => s.enqueue);
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <div className="track-table">
      <div className="track-table-head">
        <span>
          {selection && (
            <input
              aria-label="Select all recordings"
              type="checkbox"
              checked={selected.length === items.length && items.length > 0}
              onChange={(e) =>
                setSelected(e.target.checked ? items.map((t) => t.id) : [])
              }
            />
          )}
        </span>
        <span>Title</span>
        <span>Collection</span>
        <span>Year</span>
        <span>Length</span>
        <span />
      </div>
      {items.map((track, index) => (
        <TrackContextMenu key={track.id} track={track}>
          <div
            className={`track-row ${currentId === track.id ? "row-current" : ""}`}
            onDoubleClick={() => play(track.id)}
          >
            <span className="row-index">
              {selection ? (
                <input
                  aria-label={`Select ${track.title}`}
                  type="checkbox"
                  checked={selected.includes(track.id)}
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, track.id]
                        : selected.filter((id) => id !== track.id),
                    )
                  }
                />
              ) : (
                <button
                  className="row-play"
                  aria-label={`Play ${track.title}`}
                  onClick={() => play(track.id)}
                >
                  {currentId === track.id ? (
                    <span className="playing-bars">
                      <i />
                      <i />
                      <i />
                    </span>
                  ) : (
                    String(index + 1).padStart(2, "0")
                  )}
                </button>
              )}
            </span>
            <div className="row-track">
              <Artwork track={track} size="small" />
              <div>
                <strong>{track.title}</strong>
                <small>{track.reciter}</small>
              </div>
            </div>
            <span className="row-album">{track.album}</span>
            <span className="row-year">{track.year}</span>
            <span className="row-time">{formatTime(track.duration)}</span>
            <span className="row-actions">
              <button
                className={`icon-button ${favs.includes(track.id) ? "is-favorite" : ""}`}
                title="Favorite"
                onClick={() => toggleFavorite(track.id)}
              >
                <Heart
                  size={15}
                  fill={favs.includes(track.id) ? "currentColor" : "none"}
                />
              </button>
              <button
                className="icon-button"
                title={onAdd ? "Add to collection" : "Add to queue"}
                onClick={() => (onAdd ? onAdd(track) : enqueue(track.id))}
              >
                <Plus size={16} />
              </button>
              {onRemove ? (
                <button
                  className="icon-button"
                  title="Remove from collection"
                  onClick={() => onRemove(track)}
                >
                  <X size={15} />
                </button>
              ) : (
                <button
                  className="icon-button"
                  title="More options"
                  onClick={() => enqueue(track.id)}
                >
                  <MoreHorizontal size={17} />
                </button>
              )}
            </span>
          </div>
        </TrackContextMenu>
      ))}
    </div>
  );
}

export function TrackShelf({
  title,
  items,
  action,
}: {
  title: string;
  items: Track[];
  action?: () => void;
}) {
  return (
    <section className="shelf">
      <div className="section-heading">
        <div>
          <span className="overline">CURATED FOR YOUR ROOM</span>
          <h2>{title}</h2>
        </div>
        {action && (
          <button className="text-button" onClick={action}>
            View collection <span>↗</span>
          </button>
        )}
      </div>
      <div className="card-grid">
        {items.slice(0, 4).map((track) => (
          <TrackCard key={track.id} track={track} />
        ))}
      </div>
    </section>
  );
}
