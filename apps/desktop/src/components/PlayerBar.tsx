import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AudioLines,
  GripVertical,
  Heart,
  ListMusic,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat2,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { tracks, formatTime } from "../data/tracks";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";
import { Artwork } from "./Artwork";
import { AudioVisualizer } from "./AudioVisualizer";
import { SleepTimer } from "./SleepTimer";
import type { Track } from "../types";

function seek(seconds: number) {
  if (isNativeDesktop)
    window.dispatchEvent(new CustomEvent("nasheed-seek", { detail: seconds }));
  else usePlayer.setState({ elapsed: seconds });
}
function RangeStyle(value: number, max: number): CSSProperties {
  return {
    "--range-fill": `${max > 0 ? (value / max) * 100 : 0}%`,
  } as CSSProperties;
}

export function PlayerBar() {
  const currentId = usePlayer((s) => s.currentId),
    playing = usePlayer((s) => s.playing),
    elapsed = usePlayer((s) => s.elapsed),
    volume = usePlayer((s) => s.volume);
  const toggle = usePlayer((s) => s.toggle),
    next = usePlayer((s) => s.next),
    previous = usePlayer((s) => s.previous),
    favorites = usePlayer((s) => s.favorites),
    toggleFavorite = usePlayer((s) => s.toggleFavorite);
  const setExpanded = usePlayer((s) => s.setExpanded),
    setQueueOpen = usePlayer((s) => s.setQueueOpen),
    setVolume = usePlayer((s) => s.setVolume);
  const track =
    tracks.find((item) => item.id === currentId) ?? tracks[0] ?? null;
  return (
    <footer className="player-bar">
      <div className="playing-track">
        <button
          className="playing-track-open"
          aria-label={
            track ? `Open now playing: ${track.title}` : "No recording selected"
          }
          disabled={!track}
          onClick={() => setExpanded(true)}
        >
          {track ? (
            <Artwork track={track} size="small" />
          ) : (
            <div className="art-empty-small">
              <AudioLines size={16} />
            </div>
          )}
          <span className="playing-copy">
            <b>{track?.title ?? "Nothing playing"}</b>
            <small>
              {track?.reciter ??
                (isNativeDesktop
                  ? "Import a folder to begin"
                  : "Open the desktop player to scan music")}
            </small>
          </span>
        </button>
        {track && (
          <button
            className={`icon-button ${favorites.includes(track.id) ? "is-favorite" : ""}`}
            title="Toggle favorite"
            aria-label="Toggle favorite"
            onClick={() => toggleFavorite(track.id)}
          >
            <Heart
              size={16}
              fill={favorites.includes(track.id) ? "currentColor" : "none"}
            />
          </button>
        )}
      </div>
      <div className="transport">
        <div className="transport-buttons">
          <button
            className="player-icon"
            aria-label="Previous track"
            disabled={!track}
            onClick={previous}
          >
            <SkipBack size={17} fill="currentColor" />
          </button>
          <button
            className="play-circle"
            aria-label={playing ? "Pause" : "Play"}
            disabled={!track}
            onClick={toggle}
          >
            {playing ? (
              <Pause size={16} fill="currentColor" />
            ) : (
              <Play size={16} fill="currentColor" />
            )}
          </button>
          <button
            className="player-icon"
            aria-label="Next track"
            disabled={!track}
            onClick={next}
          >
            <SkipForward size={17} fill="currentColor" />
          </button>
        </div>
        <div className="progress-line">
          <span>{formatTime(elapsed)}</span>
          <input
            aria-label="Playback position"
            type="range"
            min="0"
            max={track?.duration || 1}
            value={Math.min(elapsed, track?.duration || 0)}
            disabled={!track}
            onChange={(e) => seek(Number(e.target.value))}
            style={RangeStyle(elapsed, track?.duration || 0)}
          />
          <span>{formatTime(track?.duration || 0)}</span>
        </div>
      </div>
      <div className="player-tools">
        <SleepTimer
          onExpire={() => {
            if (isNativeDesktop)
              window.dispatchEvent(
                new CustomEvent("nasheed-stop"),
              );
            usePlayer.setState({ playing: false });
          }}
        />
        <button
          className="icon-button"
          aria-label="Open playback queue"
          onClick={() => setQueueOpen(true)}
        >
          <ListMusic size={17} />
        </button>
        <button
          className="icon-button"
          aria-label="Expand player"
          disabled={!track}
          onClick={() => setExpanded(true)}
        >
          <Maximize2 size={16} />
        </button>
        <div className="volume-control">
          <Volume2 size={16} />
          <input
            aria-label="Volume"
            type="range"
            min="0"
            max="100"
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            style={RangeStyle(volume, 100)}
          />
        </div>
      </div>
    </footer>
  );
}

export function PlayerOverlays() {
  const expanded = usePlayer((s) => s.expanded),
    setExpanded = usePlayer((s) => s.setExpanded),
    currentId = usePlayer((s) => s.currentId),
    playing = usePlayer((s) => s.playing),
    elapsed = usePlayer((s) => s.elapsed);
  const toggle = usePlayer((s) => s.toggle),
    next = usePlayer((s) => s.next),
    previous = usePlayer((s) => s.previous),
    lyricsOpen = usePlayer((s) => s.lyricsOpen),
    setLyricsOpen = usePlayer((s) => s.setLyricsOpen),
    queueOpen = usePlayer((s) => s.queueOpen),
    setQueueOpen = usePlayer((s) => s.setQueueOpen),
    viz = usePlayer((s) => s.viz),
    visualizerQuality = usePlayer((s) => s.visualizerQuality),
    shuffle = usePlayer((s) => s.shuffle),
    repeatMode = usePlayer((s) => s.repeatMode),
    toggleShuffle = usePlayer((s) => s.toggleShuffle),
    cycleRepeat = usePlayer((s) => s.cycleRepeat);
  const track = tracks.find((item) => item.id === currentId) ?? null;
  return (
    <AnimatePresence>
      {expanded &&
        (track ? (
          <motion.div
            className="expanded-screen"
            key="expanded"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.28 }}
          >
            <div className={`expanded-ambient ambient-${track.palette}`} />
            <header className="expanded-top">
              <button
                className="icon-button"
                onClick={() => setExpanded(false)}
                aria-label="Close expanded player"
              >
                <Minimize2 size={18} />
              </button>
              <div>
                <span className="overline">NOW IN YOUR LISTENING ROOM</span>
                <small>
                  {isNativeDesktop
                    ? "LOCAL AUDIO · DEVICE FILE"
                    : "BROWSER PREVIEW · AUDIO UNAVAILABLE"}
                </small>
              </div>
              <button
                className="icon-button"
                onClick={() => setQueueOpen(!queueOpen)}
                aria-label="Toggle queue"
              >
                <ListMusic size={18} />
              </button>
            </header>
            <div className="expanded-body">
              <div className="expanded-art-wrap">
                <Artwork track={track} size="large" />
              </div>
              <div className="expanded-detail">
                <span className="eyebrow">{track.album}</span>
                <h1>{track.title}</h1>
                <p>
                  {track.reciter}
                  <span> · </span>
                  {track.album}
                </p>
                <div className="visualizer-panel">
                  <div className="visualizer-label">
                    <AudioLines size={14} />
                    <span>
                      {isNativeDesktop
                        ? `${viz} · live audio analysis`
                        : `${viz} · static browser preview`}
                    </span>
                  </div>
                  <AudioVisualizer
                    playing={playing}
                    mode={viz}
                    native={isNativeDesktop}
                    quality={visualizerQuality}
                  />
                </div>
                <div className="expanded-progress">
                  <input
                    aria-label="Playback position"
                    type="range"
                    min="0"
                    max={track.duration || 1}
                    value={Math.min(elapsed, track.duration || 0)}
                    onChange={(e) => seek(Number(e.target.value))}
                    style={RangeStyle(elapsed, track.duration || 0)}
                  />
                  <div>
                    <span>{formatTime(elapsed)}</span>
                    <span>{formatTime(track.duration)}</span>
                  </div>
                </div>
                <div className="expanded-controls">
                  <button
                    className={`player-icon mode-button ${shuffle ? "mode-active" : ""}`}
                    onClick={toggleShuffle}
                    aria-label={shuffle ? "Disable shuffle" : "Enable shuffle"}
                    aria-pressed={shuffle}
                  >
                    <Shuffle size={17} />
                  </button>
                  <button
                    className="player-icon"
                    onClick={previous}
                    aria-label="Previous"
                  >
                    <SkipBack size={20} />
                  </button>
                  <button
                    className="expanded-play"
                    onClick={toggle}
                    aria-label={playing ? "Pause" : "Play"}
                  >
                    {playing ? (
                      <Pause size={23} fill="currentColor" />
                    ) : (
                      <Play size={23} fill="currentColor" />
                    )}
                  </button>
                  <button
                    className="player-icon"
                    onClick={next}
                    aria-label="Next"
                  >
                    <SkipForward size={20} />
                  </button>
                  <button
                    className={`player-icon mode-button ${repeatMode !== "off" ? "mode-active" : ""}`}
                    onClick={cycleRepeat}
                    aria-label={`Repeat ${repeatMode}`}
                    title={`Repeat: ${repeatMode}`}
                  >
                    <Repeat2 size={17} />
                    {repeatMode === "one" && <small>1</small>}
                  </button>
                </div>
                <div className="expanded-tabs">
                  <button
                    className={!lyricsOpen ? "selected" : ""}
                    onClick={() => setLyricsOpen(false)}
                  >
                    Listening details
                  </button>
                  <button
                    className={lyricsOpen ? "selected" : ""}
                    onClick={() => setLyricsOpen(true)}
                  >
                    Lyrics
                  </button>
                </div>
                {lyricsOpen ? (
                  <Lyrics track={track} elapsed={elapsed} />
                ) : (
                  <div className="playback-note">
                    <span className="status-dot" />{" "}
                    {isNativeDesktop
                      ? "Playing a local audio file on this device."
                      : "The browser preview does not output audio."}
                  </div>
                )}
              </div>
            </div>
            {queueOpen && <QueueDrawer onClose={() => setQueueOpen(false)} />}
          </motion.div>
        ) : (
          <motion.div
            key="expanded-empty"
            className="expanded-screen empty-player"
          >
            <button
              className="icon-button"
              onClick={() => setExpanded(false)}
              aria-label="Close player"
            >
              <Minimize2 size={18} />
            </button>
            <div>
              <AudioLines size={30} />
              <h2>No recording selected</h2>
              <p>
                {isNativeDesktop
                  ? "Import a local folder to start listening."
                  : "Open the desktop player to scan local music."}
              </p>
            </div>
          </motion.div>
        ))}
    </AnimatePresence>
  );
}

function Lyrics({ track, elapsed }: { track: Track; elapsed: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const source = track.lyrics?.trim() || "";
  const lines = source
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      const m = line.match(/^\[(\d{1,2}):(\d{2}(?:\.\d+)?)\](.*)$/);
      return {
        time: m ? Number(m[1]) * 60 + Number(m[2]) : null,
        text: m ? m[3]!.trim() : line.trim(),
      };
    });
  const current = lines.reduce(
    (last, line, index) =>
      line.time !== null && line.time <= elapsed ? index : last,
    -1,
  );
  useEffect(() => {
    ref.current
      ?.querySelector(".lyric-current")
      ?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [current]);
  if (!lines.length)
    return (
      <div className="lyrics-panel">
        <span className="overline">NO LYRICS AVAILABLE</span>
        <p>No embedded or sidecar lyrics were found for this recording.</p>
      </div>
    );
  return (
    <div className="lyrics-panel lyric-lines" ref={ref}>
      <span className="overline">
        {lines.some((line) => line.time !== null)
          ? "TIMED LYRICS"
          : "PLAIN TEXT"}
      </span>
      {lines.map((line, i) => (
        <p
          key={`${i}-${line.text}`}
          className={i === current ? "lyric-current" : ""}
        >
          {line.text}
        </p>
      ))}
    </div>
  );
}

export function QueueDrawer({ onClose }: { onClose: () => void }) {
  const queue = usePlayer((s) => s.queue),
    currentId = usePlayer((s) => s.currentId),
    remove = usePlayer((s) => s.removeQueued),
    clear = usePlayer((s) => s.clearQueue),
    play = usePlayer((s) => s.play),
    enqueue = usePlayer((s) => s.enqueue),
    snapshots = usePlayer((s) => s.queueSnapshots),
    saveQueueSnapshot = usePlayer((s) => s.saveQueueSnapshot),
    loadQueueSnapshot = usePlayer((s) => s.loadQueueSnapshot),
    deleteQueueSnapshot = usePlayer((s) => s.deleteQueueSnapshot);
  const [dragId, setDragId] = useState<string | null>(null);
  const visible = queue
    .map((id) => tracks.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));
  const current = tracks.find((t) => t.id === currentId) ?? null;
  const move = (target: string) => {
    if (!dragId || dragId === target) return;
    const ids = [...usePlayer.getState().queue];
    const from = ids.indexOf(dragId),
      to = ids.indexOf(target);
    if (from < 0 || to < 0) return;
    ids.splice(to, 0, ...ids.splice(from, 1));
    usePlayer.setState({ queue: ids });
    setDragId(null);
  };
  return (
    <motion.aside
      className="queue-drawer"
      initial={{ x: 360, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 360, opacity: 0 }}
    >
      <div className="drawer-head">
        <div>
          <span className="overline">UP NEXT</span>
          <h3>
            Listening queue <small>{visible.length}</small>
          </h3>
        </div>
        <button
          className="icon-button"
          onClick={onClose}
          aria-label="Close queue"
        >
          <X size={17} />
        </button>
      </div>
      {current ? (
        <div className="queue-current">
          <Artwork track={current} size="small" />
          <div>
            <small>NOW PLAYING · {isNativeDesktop ? "LOCAL" : "PREVIEW"}</small>
            <b>{current.title}</b>
          </div>
        </div>
      ) : (
        <div className="queue-empty">No track selected.</div>
      )}
      <div className="queue-list">
        {visible.map((t, i) => (
          <div
            key={`${t.id}-${i}`}
            draggable
            onDragStart={() => setDragId(t.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => move(t.id)}
            className={`queue-row ${t.id === currentId ? "queue-active" : ""}`}
          >
            <GripVertical size={14} className="drag-handle" />
            <button className="queue-track" onClick={() => play(t.id)}>
              <b>{t.title}</b>
              <small>{t.reciter}</small>
            </button>
            <span>{formatTime(t.duration)}</span>
            <button
              className="icon-button"
              aria-label={`Remove ${t.title} from queue`}
              onClick={() => remove(t.id)}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
      <div className="queue-footer">
        <button className="quiet-button" onClick={clear}>
          <Trash2 size={14} /> Clear queue
        </button>
        {tracks[0] && (
          <button
            className="quiet-button"
            onClick={() => enqueue(tracks[visible.length % tracks.length]!.id)}
          >
            <Plus size={14} /> Add next track
          </button>
        )}
        <button
          className="quiet-button"
          onClick={() => {
            const name = window.prompt("Name this queue snapshot", "My queue");
            if (name?.trim()) saveQueueSnapshot(name.trim());
          }}
          disabled={!visible.length}
        >
          <ListMusic size={14} /> Save queue
        </button>
      </div>
      {snapshots.length > 0 && (
        <div className="queue-snapshots">
          <span className="overline">SAVED QUEUES</span>
          {snapshots.map((snap) => (
            <div className="queue-snapshot-row" key={snap.at}>
              <button
                className="queue-snapshot-name"
                onClick={() => loadQueueSnapshot(snap.at)}
                title="Restore this queue"
              >
                <ListMusic size={13} />
                {snap.name}
                <small>{snap.ids.length}</small>
              </button>
              <button
                className="icon-button"
                aria-label={`Delete ${snap.name}`}
                onClick={() => deleteQueueSnapshot(snap.at)}
              >
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </motion.aside>
  );
}
