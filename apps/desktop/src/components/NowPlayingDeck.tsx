import { type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AudioLines,
  Heart,
  ListMusic,
  Maximize2,
  Pause,
  Play,
  Repeat2,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { formatTime } from "../lib/format";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";
import { Artwork } from "./Artwork";
import { MagneticButton } from "@/components/ui/magnetic-button";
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

/** Persistent right-side Now Playing pane — replaces the old bottom bar +
 *  fullscreen overlay + queue drawer paradigm. */
export function NowPlayingDeck() {
  const currentId = usePlayer((s) => s.currentId),
    playing = usePlayer((s) => s.playing),
    elapsed = usePlayer((s) => s.elapsed),
    volume = usePlayer((s) => s.volume),
    queue = usePlayer((s) => s.queue),
    queueOpen = usePlayer((s) => s.queueOpen),
    setQueueOpen = usePlayer((s) => s.setQueueOpen),
    favorites = usePlayer((s) => s.favorites),
    toggleFavorite = usePlayer((s) => s.toggleFavorite),
    shuffle = usePlayer((s) => s.shuffle),
    toggleShuffle = usePlayer((s) => s.toggleShuffle),
    repeatMode = usePlayer((s) => s.repeatMode),
    cycleRepeat = usePlayer((s) => s.cycleRepeat),
    viz = usePlayer((s) => s.viz),
    visualizerQuality = usePlayer((s) => s.visualizerQuality),
    clearQueue = usePlayer((s) => s.clearQueue);
  const toggle = usePlayer((s) => s.toggle),
    next = usePlayer((s) => s.next),
    previous = usePlayer((s) => s.previous),
    setVolume = usePlayer((s) => s.setVolume),
    setExpanded = usePlayer((s) => s.setExpanded);

  const allTracks = usePlayer((s) => s.tracks);
  const track = allTracks.find((item) => item.id === currentId) ?? null;
  const queued = queue
    .map((id) => allTracks.find((t) => t.id === id))
    .filter((t): t is Track => Boolean(t));

  return (
    <aside className="deck" aria-label="Now playing">
      <div className="deck-head">
        <span className="overline">NOW PLAYING</span>
        {track && (
          <button
            className="icon-btn"
            onClick={() => setExpanded(true)}
            aria-label="Expand to full screen"
            title="Full screen"
          >
            <Maximize2 size={16} />
          </button>
        )}
      </div>
      <div className="deck-body">
        {!track ? (
          <div className="deck-empty">
            <AudioLines size={30} />
            <p style={{ marginTop: 12 }}>
              {isNativeDesktop
                ? "Import a local folder to start listening."
                : "Open the desktop player to scan local music."}
            </p>
          </div>
        ) : (
          <>
            <div className="deck-art-wrap">
              <Artwork track={track} size="large" />
            </div>
            <span className="deck-eyebrow">{track.album}</span>
            <h2 className="deck-title">{track.title}</h2>
            <p className="deck-subtitle">{track.reciter}</p>

            <div className="transport">
              <button
                className={`transport-btn mode-button ${
                  shuffle ? "mode-active" : ""
                }`}
                onClick={toggleShuffle}
                aria-label="Shuffle"
                aria-pressed={shuffle}
              >
                <Shuffle size={17} />
              </button>
              <button
                className="transport-btn"
                onClick={previous}
                aria-label="Previous"
              >
                <SkipBack size={20} fill="currentColor" />
              </button>
              <MagneticButton
                className="transport-play"
                onClick={toggle}
                aria-label={playing ? "Pause" : "Play"}
              >
                {playing ? (
                  <Pause size={24} fill="currentColor" />
                ) : (
                  <Play size={24} fill="currentColor" />
                )}
              </MagneticButton>
              <button
                className="transport-btn"
                onClick={next}
                aria-label="Next"
              >
                <SkipForward size={20} fill="currentColor" />
              </button>
              <button
                className={`transport-btn mode-button ${
                  repeatMode !== "off" ? "mode-active" : ""
                }`}
                onClick={cycleRepeat}
                aria-label={`Repeat ${repeatMode}`}
                title={`Repeat: ${repeatMode}`}
              >
                <Repeat2 size={17} />
                {repeatMode === "one" && (
                  <small style={{ fontSize: 9 }}>1</small>
                )}
              </button>
            </div>

            <div className="deck-group">
              <span className="group-label">PLAYBACK</span>
              <div className="seek-bar">
                <input
                  aria-label="Playback position"
                  type="range"
                  min="0"
                  max={track.duration || 1}
                  value={Math.min(elapsed, track.duration || 0)}
                  onChange={(e) => seek(Number(e.target.value))}
                  style={RangeStyle(elapsed, track.duration || 0)}
                />
                <div className="seek-times">
                  <span>{formatTime(elapsed)}</span>
                  <span>{formatTime(track.duration)}</span>
                </div>
              </div>
            </div>

            <div className="deck-group">
              <span className="group-label">SOUND</span>
              <div className="deck-actions">
                <button
                  className={`tool-btn ${
                    favorites.includes(track.id) ? "is-favorite" : ""
                  }`}
                  onClick={() => toggleFavorite(track.id)}
                  aria-label="Toggle favorite"
                  title="Toggle favorite"
                >
                  <Heart
                    size={17}
                    fill={favorites.includes(track.id) ? "currentColor" : "none"}
                  />
                </button>
                <SleepTimer
                  onExpire={() => {
                    if (isNativeDesktop)
                      window.dispatchEvent(new CustomEvent("nasheed-stop"));
                    usePlayer.setState({ playing: false });
                  }}
                />
                <button
                  className={`tool-btn ${queueOpen ? "active" : ""}`}
                  onClick={() => setQueueOpen(!queueOpen)}
                  aria-label="Toggle queue"
                  title="Queue"
                >
                  <ListMusic size={17} />
                </button>
              </div>
              <div className="deck-volume">
                {volume === 0 ? (
                  <VolumeX size={15} />
                ) : (
                  <Volume2 size={15} />
                )}
                <input
                  aria-label="Volume"
                  type="range"
                  min="0"
                  max="100"
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  style={RangeStyle(volume, 100)}
                />
                <span className="vol-value">{volume}</span>
              </div>
            </div>

            <div className="deck-group">
              <span className="group-label">VISUALIZER</span>
              <div className="deck-viz">
                <AudioVisualizer
                  playing={playing}
                  mode={viz}
                  native={isNativeDesktop}
                  quality={visualizerQuality}
                />
              </div>
            </div>

            <div className="deck-tabs">
              <button
                className={`deck-tab ${!queueOpen ? "active" : ""}`}
                onClick={() => setQueueOpen(false)}
              >
                Details
              </button>
              <button
                className={`deck-tab ${queueOpen ? "active" : ""}`}
                onClick={() => setQueueOpen(true)}
              >
                Queue ({queued.length})
              </button>
            </div>

            {queueOpen ? (
              <div className="deck-queue">
                {queued.length === 0 ? (
                  <div className="deck-empty">Your queue is empty.</div>
                ) : (
                  queued.map((t, i) => (
                    <button
                      key={`${t.id}-${i}`}
                      className={`queue-row ${
                        t.id === currentId ? "queue-active" : ""
                      }`}
                      onClick={() => usePlayer.getState().play(t.id)}
                    >
                      <div className="q-art">
                        <Artwork track={t} />
                      </div>
                      <div className="q-meta">
                        <b>{t.title}</b>
                        <small>{t.reciter}</small>
                      </div>
                      <span className="q-time">{formatTime(t.duration)}</span>
                    </button>
                  ))
                )}
                {queued.length > 0 && (
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ marginTop: 10, width: "100%" }}
                    onClick={() => clearQueue()}
                  >
                    <Trash2 size={14} /> Clear queue
                  </button>
                )}
              </div>
            ) : (
              <div className="lyrics-panel">
                <span className="overline">
                  {track.lyrics?.trim()
                    ? "LYRICS"
                    : "NO LYRICS AVAILABLE"}
                </span>
                {track.lyrics?.trim()
                  ? track.lyrics
                  : "No embedded or sidecar lyrics were found for this recording."}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

/** Full-screen immersive expanded view (triggered from the deck expand button). */
export function ExpandedStage() {
  const expanded = usePlayer((s) => s.expanded),
    setExpanded = usePlayer((s) => s.setExpanded),
    currentId = usePlayer((s) => s.currentId),
    playing = usePlayer((s) => s.playing),
    elapsed = usePlayer((s) => s.elapsed),
    lyricsOpen = usePlayer((s) => s.lyricsOpen),
    setLyricsOpen = usePlayer((s) => s.setLyricsOpen),
    viz = usePlayer((s) => s.viz),
    visualizerQuality = usePlayer((s) => s.visualizerQuality);
  const toggle = usePlayer((s) => s.toggle),
    next = usePlayer((s) => s.next),
    previous = usePlayer((s) => s.previous);
  const allTracks = usePlayer((s) => s.tracks);
  const track = allTracks.find((item) => item.id === currentId) ?? null;

  return (
    <AnimatePresence>
      {expanded &&
        (track ? (
          <motion.div
            className="expanded-stage"
            key="expanded"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="expanded-ambient" />
            <header className="expanded-top">
              <button
                className="icon-btn"
                onClick={() => setExpanded(false)}
                aria-label="Close expanded player"
              >
                <X size={20} />
              </button>
              <div>
                <span className="eyebrow">NOW IN YOUR LISTENING ROOM</span>
                <small>
                  {isNativeDesktop ? "LOCAL AUDIO · DEVICE FILE" : "BROWSER PREVIEW"}
                </small>
              </div>
              <span style={{ width: 36 }} />
            </header>
            <div className="expanded-body">
              <div className="expanded-art-wrap">
                <Artwork track={track} size="large" />
              </div>
              <div className="expanded-detail">
                <span className="eyebrow">{track.album}</span>
                <h1>{track.title}</h1>
                <p>
                  {track.reciter} <span> · </span> {track.album}
                </p>
                <div className="expanded-viz">
                  <AudioVisualizer
                    playing={playing}
                    mode={viz}
                    native={isNativeDesktop}
                    quality={visualizerQuality}
                  />
                </div>
                <div className="expanded-progress">
                  <div className="progress-track">
                    <span
                      className="progress-fill"
                      style={{
                        width: `${
                          track.duration
                            ? Math.min(100, (elapsed / track.duration) * 100)
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 7, fontSize: 10, color: "var(--text-3)" }}>
                    <span>{formatTime(elapsed)}</span>
                    <span>{formatTime(track.duration)}</span>
                  </div>
                </div>
                <div className="transport">
                  <button
                    className="transport-btn"
                    onClick={previous}
                    aria-label="Previous"
                  >
                    <SkipBack size={20} fill="currentColor" />
                  </button>
                  <MagneticButton
                    className="transport-play"
                    onClick={toggle}
                    aria-label={playing ? "Pause" : "Play"}
                  >
                    {playing ? (
                      <Pause size={24} fill="currentColor" />
                    ) : (
                      <Play size={24} fill="currentColor" />
                    )}
                  </MagneticButton>
                  <button className="transport-btn" onClick={next} aria-label="Next">
                    <SkipForward size={20} fill="currentColor" />
                  </button>
                </div>
                <div className="expanded-tabs">
                  <button
                    className={!lyricsOpen ? "active" : ""}
                    onClick={() => setLyricsOpen(false)}
                  >
                    Details
                  </button>
                  <button
                    className={lyricsOpen ? "active" : ""}
                    onClick={() => setLyricsOpen(true)}
                  >
                    Lyrics
                  </button>
                </div>
                {lyricsOpen ? (
                  <Lyrics track={track} elapsed={elapsed} />
                ) : (
                  <div style={{ fontSize: 12, color: "var(--text-2)" }}>
                    {isNativeDesktop
                      ? "Playing a local audio file on this device."
                      : "The browser preview does not output audio."}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        ) : null)}
    </AnimatePresence>
  );
}

function Lyrics({ track, elapsed }: { track: Track; elapsed: number }) {
  const lines = track.lyrics
    ?.trim()
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      const m = line.match(/^\[(\d{1,2}):(\d{2}(?:\.\d+)?)\](.*)$/);
      return {
        time: m ? Number(m[1]) * 60 + Number(m[2]) : null,
        text: m ? m[3]!.trim() : line.trim(),
      };
    });
  const current = lines
    ? lines.reduce(
        (last, line, index) =>
          line.time !== null && line.time <= elapsed ? index : last,
        -1,
      )
    : -1;
  if (!lines || !lines.length)
    return (
      <div className="lyrics-panel">
        <span className="overline">NO LYRICS AVAILABLE</span>
        <p>No embedded or sidecar lyrics were found for this recording.</p>
      </div>
    );
  return (
    <div className="lyrics-panel">
      <span className="overline">
        {lines.some((line) => line.time !== null) ? "TIMED LYRICS" : "PLAIN TEXT"}
      </span>
      {lines.map((line, i) => (
        <p key={`${i}-${line.text}`} className={i === current ? "lyric-current" : ""}>
          {line.text}
        </p>
      ))}
    </div>
  );
}
