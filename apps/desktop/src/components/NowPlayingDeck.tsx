import { type CSSProperties, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AudioLines,
  Gauge,
  Heart,
  ListMusic,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatTime } from "../lib/format";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";
import { Artwork } from "./Artwork";
import { MagneticButton } from "@/components/ui/magnetic-button";
import { AudioVisualizer } from "./AudioVisualizer";
import { EqPanel } from "./EqPanel";
import { SleepTimer } from "./SleepTimer";
import type { Track } from "../types";

function seek(seconds: number) {
  if (isNativeDesktop)
    window.dispatchEvent(new CustomEvent("nasheed-seek", { detail: seconds }));
  else usePlayer.setState({ elapsed: seconds });
}
function RangeStyle(value: number, max: number): CSSProperties {
  return { "--range-fill": `${max > 0 ? (value / max) * 100 : 0}%` } as CSSProperties;
}
const SPEEDS = [1, 1.1, 1.2, 0.8] as const;
const speedLabel = (speed: number) => `${Number.isInteger(speed) ? speed : speed.toFixed(1)}×`;

/** Right-hand Now Playing rail — artwork, live visualizer, transport, sound tools and tabs. */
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
    setExpanded = usePlayer((s) => s.setExpanded),
    toggleZenMode = usePlayer((s) => s.toggleZenMode),
    equalizerEnabled = usePlayer((s) => s.equalizerEnabled),
    setEqualizerEnabled = usePlayer((s) => s.setEqualizerEnabled);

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
          <div className="deck-head-actions">
            <button
              className="icon-btn"
              onClick={toggleZenMode}
              aria-label="Enter zen mode"
              title="Zen mode (Z)"
            >
              <Sparkles size={16} />
            </button>
            <button
              className="icon-btn"
              onClick={() => setExpanded(true)}
              aria-label="Open full-screen player"
              title="Full screen"
            >
              <Maximize2 size={16} />
            </button>
          </div>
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
              <Artwork track={track} size="large" className="deck-art" />
              <span className="deck-art-glow" aria-hidden />
            </div>

            <span className="deck-eyebrow">{track.album}</span>
            <h2 className="deck-title">{track.title}</h2>
            <p className="deck-subtitle">{track.reciter}</p>

            <div className="transport">
              <button
                className={`transport-btn mode-button ${shuffle ? "mode-active" : ""}`}
                onClick={toggleShuffle}
                aria-label="Shuffle"
                aria-pressed={shuffle}
              >
                <Shuffle size={17} />
              </button>
              <button className="transport-btn" onClick={previous} aria-label="Previous">
                <SkipBack size={20} fill="currentColor" />
              </button>
              <MagneticButton className="transport-play" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
                {playing ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
              </MagneticButton>
              <button className="transport-btn" onClick={next} aria-label="Next">
                <SkipForward size={20} fill="currentColor" />
              </button>
              <button
                className={`transport-btn mode-button ${repeatMode !== "off" ? "mode-active" : ""}`}
                onClick={cycleRepeat}
                aria-label={`Repeat ${repeatMode}`}
                title={`Repeat: ${repeatMode}`}
                aria-pressed={repeatMode !== "off"}
              >
                <Repeat2 size={17} />
                {repeatMode === "one" && <small style={{ fontSize: 9 }}>1</small>}
              </button>
            </div>

            <div className="seek-bar">
              <input
                aria-label="Playback position"
                type="range"
                min={0}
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

            <div className="deck-viz">
              <AudioVisualizer playing={playing} mode={viz} native={isNativeDesktop} quality={visualizerQuality} />
            </div>

            <div className="deck-actions">
              <button
                className={`tool-btn ${favorites.includes(track.id) ? "is-favorite" : ""}`}
                onClick={() => toggleFavorite(track.id)}
                aria-label="Toggle favorite"
                title="Favorite"
                aria-pressed={favorites.includes(track.id)}
              >
                <Heart size={17} fill={favorites.includes(track.id) ? "currentColor" : "none"} />
              </button>
              <button
                className={`tool-btn ${equalizerEnabled ? "active" : ""}`}
                onClick={() => setEqualizerEnabled(!equalizerEnabled)}
                aria-label="Toggle equalizer"
                title="Equalizer on/off"
                aria-pressed={equalizerEnabled}
              >
                <SlidersHorizontal size={17} />
              </button>
              <SleepTimer
                onExpire={() => {
                  if (isNativeDesktop) window.dispatchEvent(new CustomEvent("nasheed-stop"));
                  usePlayer.setState({ playing: false });
                }}
              />
              <button
                className={`tool-btn ${queueOpen ? "active" : ""}`}
                onClick={() => setQueueOpen(!queueOpen)}
                aria-label="Toggle queue"
                title="Queue"
                aria-pressed={queueOpen}
              >
                <ListMusic size={17} />
              </button>
              <button className="tool-btn" onClick={toggleZenMode} aria-label="Zen mode" title="Zen mode (Z)">
                <Sparkles size={17} />
              </button>
            </div>

            <div className="deck-volume">
              {volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
              <input
                aria-label="Volume"
                type="range"
                min={0}
                max={100}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                style={RangeStyle(volume, 100)}
              />
              <span className="vol-value">{volume}</span>
            </div>

            <div className="deck-tabs">
              <button className={`deck-tab ${!queueOpen ? "active" : ""}`} onClick={() => setQueueOpen(false)}>
                Lyrics
              </button>
              <button className={`deck-tab ${queueOpen ? "active" : ""}`} onClick={() => setQueueOpen(true)}>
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
                      className={`queue-row ${t.id === currentId ? "queue-active" : ""}`}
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
                  <button className="btn btn-ghost btn-sm" style={{ marginTop: 10, width: "100%" }} onClick={() => clearQueue()}>
                    <Trash2 size={14} /> Clear queue
                  </button>
                )}
              </div>
            ) : (
              <div className="lyrics-panel">
                <span className="overline">{track.lyrics?.trim() ? "LYRICS" : "NO LYRICS AVAILABLE"}</span>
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

/**
 * Immersive full-screen player — ambient backdrop drawn from the accent,
 * large artwork, live visualizer, full transport, tabs for Lyrics / Queue /
 * Equalizer, plus one-tap Zen mode.
 */
export function ExpandedStage() {
  const expanded = usePlayer((s) => s.expanded),
    setExpanded = usePlayer((s) => s.setExpanded),
    currentId = usePlayer((s) => s.currentId),
    playing = usePlayer((s) => s.playing),
    elapsed = usePlayer((s) => s.elapsed),
    viz = usePlayer((s) => s.viz),
    visualizerQuality = usePlayer((s) => s.visualizerQuality),
    favorites = usePlayer((s) => s.favorites),
    toggleFavorite = usePlayer((s) => s.toggleFavorite),
    shuffle = usePlayer((s) => s.shuffle),
    toggleShuffle = usePlayer((s) => s.toggleShuffle),
    repeatMode = usePlayer((s) => s.repeatMode),
    cycleRepeat = usePlayer((s) => s.cycleRepeat),
    speed = usePlayer((s) => s.speed),
    setSpeed = usePlayer((s) => s.setSpeed),
    volume = usePlayer((s) => s.volume),
    setVolume = usePlayer((s) => s.setVolume);
  const toggle = usePlayer((s) => s.toggle),
    next = usePlayer((s) => s.next),
    previous = usePlayer((s) => s.previous),
    toggleZenMode = usePlayer((s) => s.toggleZenMode),
    equalizerEnabled = usePlayer((s) => s.equalizerEnabled),
    setEqualizerEnabled = usePlayer((s) => s.setEqualizerEnabled);
  const allTracks = usePlayer((s) => s.tracks);
  const track = allTracks.find((item) => item.id === currentId) ?? null;

  // Esc closes the full-screen player (and Zen handles its own keys).
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !usePlayer.getState().zenMode) setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded, setExpanded]);

  const cycleSpeed = () => {
    const index = SPEEDS.indexOf(speed as (typeof SPEEDS)[number]);
    setSpeed(SPEEDS[(index + 1) % SPEEDS.length]!);
  };
  const favorite = track ? favorites.includes(track.id) : false;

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
            transition={{ duration: 0.35 }}
          >
            <div className="expanded-ambient" aria-hidden />
            <div className="expanded-grain" aria-hidden />

            <header className="expanded-top">
              <button className="icon-btn expanded-close" onClick={() => setExpanded(false)} aria-label="Close full-screen player" title="Close (Esc)">
                <Minimize2 size={20} />
              </button>
              <div className="expanded-top-center">
                <span className="eyebrow">NOW PLAYING · FULL SCREEN</span>
                <small>{isNativeDesktop ? "Local audio · device file" : "Browser preview"}</small>
              </div>
              <div className="expanded-top-actions">
                <button
                  className={`icon-btn ${equalizerEnabled ? "icon-btn-active" : ""}`}
                  onClick={() => setEqualizerEnabled(!equalizerEnabled)}
                  aria-label="Toggle equalizer"
                  title="Equalizer"
                  aria-pressed={equalizerEnabled}
                >
                  <SlidersHorizontal size={17} />
                </button>
                <button className="icon-btn zen-entry" onClick={toggleZenMode} aria-label="Enter zen mode" title="Zen mode (Z)">
                  <Sparkles size={17} />
                </button>
                <SleepTimer
                  onExpire={() => {
                    if (isNativeDesktop) window.dispatchEvent(new CustomEvent("nasheed-stop"));
                    usePlayer.setState({ playing: false });
                  }}
                />
              </div>
            </header>

            <div className="expanded-body">
              <div className="expanded-art-col">
                <div className="expanded-art-wrap">
                  <Artwork track={track} size="large" className="expanded-art" />
                  <span className="expanded-art-halo" aria-hidden />
                </div>
              </div>

              <div className="expanded-detail">
                <span className="eyebrow">{track.album}</span>
                <h1>{track.title}</h1>
                <p className="expanded-reciter">{track.reciter} <span>·</span> {track.album}</p>

                <div className="expanded-viz">
                  <AudioVisualizer playing={playing} mode={viz} native={isNativeDesktop} quality={visualizerQuality} />
                </div>

                <div className="seek-bar expanded-seek">
                  <input
                    aria-label="Playback position"
                    type="range"
                    min={0}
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

                <div className="transport expanded-transport">
                  <button className={`transport-btn mode-button ${shuffle ? "mode-active" : ""}`} onClick={toggleShuffle} aria-label="Shuffle" aria-pressed={shuffle}>
                    <Shuffle size={19} />
                  </button>
                  <button className="transport-btn" onClick={previous} aria-label="Previous">
                    <SkipBack size={24} fill="currentColor" />
                  </button>
                  <MagneticButton className="transport-play transport-play-xl" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
                    {playing ? <Pause size={30} fill="currentColor" /> : <Play size={30} fill="currentColor" />}
                  </MagneticButton>
                  <button className="transport-btn" onClick={next} aria-label="Next">
                    <SkipForward size={24} fill="currentColor" />
                  </button>
                  <button
                    className={`transport-btn mode-button ${repeatMode !== "off" ? "mode-active" : ""}`}
                    onClick={cycleRepeat}
                    aria-label={`Repeat ${repeatMode}`}
                    aria-pressed={repeatMode !== "off"}
                  >
                    <Repeat2 size={19} />
                    {repeatMode === "one" && <small style={{ fontSize: 10 }}>1</small>}
                  </button>
                </div>

                <div className="expanded-subactions">
                  <button
                    className={`tool-btn ${favorite ? "is-favorite" : ""}`}
                    onClick={() => toggleFavorite(track.id)}
                    aria-label="Toggle favorite"
                    aria-pressed={favorite}
                    title="Favorite"
                  >
                    <Heart size={18} fill={favorite ? "currentColor" : "none"} />
                  </button>
                  <button className="tool-btn tool-btn-wide" onClick={cycleSpeed} aria-label="Cycle playback speed" title="Playback speed">
                    <Gauge size={17} /> {speedLabel(speed)}
                  </button>
                  <div className="expanded-volume" aria-hidden={false}>
                    {volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
                    <input
                      aria-label="Volume"
                      type="range"
                      min={0}
                      max={100}
                      value={volume}
                      onChange={(e) => setVolume(Number(e.target.value))}
                      style={RangeStyle(volume, 100)}
                    />
                  </div>
                </div>

                <ExpandedTabs />
              </div>
            </div>
          </motion.div>
        ) : null)}
    </AnimatePresence>
  );
}

/** Tabs inside the full-screen player: Lyrics · Queue · Equalizer. */
function ExpandedTabs() {
  const setLyricsOpen = usePlayer((s) => s.setLyricsOpen);
  const queueOpen = usePlayer((s) => s.queueOpen);
  const setQueueOpen = usePlayer((s) => s.setQueueOpen);
  const currentId = usePlayer((s) => s.currentId);
  const allTracks = usePlayer((s) => s.tracks);
  const track = allTracks.find((item) => item.id === currentId) ?? null;
  const queue = usePlayer((s) => s.queue);
  const clearQueue = usePlayer((s) => s.clearQueue);
  const queued = queue
    .map((id) => allTracks.find((t) => t.id === id))
    .filter((t): t is Track => Boolean(t));
  const [eqTab, setEqTab] = useState(false);
  const elapsed = usePlayer((s) => s.elapsed);

  const active: "lyrics" | "queue" | "eq" = eqTab ? "eq" : queueOpen ? "queue" : "lyrics";

  return (
    <div className="expanded-tabs-wrap">
      <div className="expanded-tabs" role="tablist" aria-label="Player panels">
        <button role="tab" aria-selected={active === "lyrics"} className={active === "lyrics" ? "active" : ""} onClick={() => { setEqTab(false); setLyricsOpen(true); setQueueOpen(false); }}>
          Lyrics
        </button>
        <button role="tab" aria-selected={active === "queue"} className={active === "queue" ? "active" : ""} onClick={() => { setEqTab(false); setQueueOpen(true); setLyricsOpen(false); }}>
          Queue ({queued.length})
        </button>
        <button role="tab" aria-selected={active === "eq"} className={active === "eq" ? "active" : ""} onClick={() => { setEqTab(true); setLyricsOpen(false); setQueueOpen(false); }}>
          Equalizer
        </button>
      </div>

      <div className="expanded-tab-panel" role="tabpanel">
        {active === "lyrics" && (track ? <Lyrics track={track} elapsed={elapsed} /> : null)}
        {active === "eq" && <EqPanel idSuffix="expanded" />}
        {active === "queue" && (
          <div className="deck-queue expanded-queue">
            {queued.length === 0 ? (
              <div className="deck-empty">Your queue is empty.</div>
            ) : (
              queued.map((t, i) => (
                <button
                  key={`${t.id}-${i}`}
                  className={`queue-row ${t.id === currentId ? "queue-active" : ""}`}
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
              <button className="btn btn-ghost btn-sm" style={{ marginTop: 8, width: "100%" }} onClick={() => clearQueue()}>
                <Trash2 size={14} /> Clear queue
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Lyrics({ track, elapsed }: { track: Track; elapsed: number }) {
  const lines = track.lyrics
    ?.trim()
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      const m = line.match(/^\[(\d{1,2}):(\d{2}(?:\.\d+)?)\](.*)$/);
      return { time: m ? Number(m[1]) * 60 + Number(m[2]) : null, text: m ? m[3]!.trim() : line.trim() };
    });
  const current = lines
    ? lines.reduce((last, line, index) => (line.time !== null && line.time <= elapsed ? index : last), -1)
    : -1;
  if (!lines || !lines.length)
    return (
      <div className="lyrics-panel">
        <span className="overline">NO LYRICS AVAILABLE</span>
        <p>No embedded or sidecar lyrics were found for this recording.</p>
      </div>
    );
  return (
    <div className="lyrics-panel expanded-lyrics">
      <span className="overline">{lines.some((line) => line.time !== null) ? "TIMED LYRICS" : "PLAIN TEXT"}</span>
      {lines.map((line, i) => (
        <p key={`${i}-${line.text}`} className={i === current ? "lyric-current" : ""}>
          {line.text}
        </p>
      ))}
    </div>
  );
}
