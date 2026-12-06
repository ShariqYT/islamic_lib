import { type CSSProperties, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Gauge,
  Heart,
  Minimize2,
  Pause,
  Play,
  Repeat2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Waves,
  Feather,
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
import { Particles } from "./Particles";
import { useLiveProgress } from "../lib/liveProgress";
import { VISUALIZER_OPTIONS } from "../lib/visualizer";
import { HintTooltip } from "./ui/tooltip";
import { Select } from "./ui/select";
import type { Track } from "../types";

function seek(seconds: number) {
  if (isNativeDesktop)
    window.dispatchEvent(new CustomEvent("nasheed-seek", { detail: seconds }));
  else usePlayer.setState({ elapsed: seconds, elapsedFloat: seconds });
}
function RangeStyle(value: number, max: number): CSSProperties {
  return { "--range-fill": `${max > 0 ? (value / max) * 100 : 0}%` } as CSSProperties;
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
    visualizerFps = usePlayer((s) => s.visualizerFps),
    setViz = usePlayer((s) => s.setViz),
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
    setPage = usePlayer((s) => s.setPage),
    toggleZenMode = usePlayer((s) => s.toggleZenMode),
    equalizerEnabled = usePlayer((s) => s.equalizerEnabled),
    setEqualizerEnabled = usePlayer((s) => s.setEqualizerEnabled);
  const allTracks = usePlayer((s) => s.tracks);
  const track = allTracks.find((item) => item.id === currentId) ?? null;
  const duration = track?.duration ?? 0;
  const expandedSeekRef = useRef<HTMLInputElement | null>(null);
  const { scrubTo } = useLiveProgress(duration, (_seconds, pct) => {
    const input = expandedSeekRef.current;
    if (!input) return;
    input.style.setProperty("--range-fill", `${pct}%`);
    const bufferedSecs = usePlayer.getState().buffered;
    input.style.setProperty("--range-buffered", `${duration > 0 ? Math.min(100, (bufferedSecs / duration) * 100) : 0}%`);
    if (document.activeElement !== input) {
      input.value = String(Math.min((pct / 100) * duration, duration));
    }
  });
  const navigate = useNavigate();
  const openStats = () => {
    setExpanded(false);
    setPage("stats");
    navigate("/stats");
  };

  // Esc closes the full-screen player (and Zen handles its own keys).
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !usePlayer.getState().zenMode) setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded, setExpanded]);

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
            transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
          >
            <div className="expanded-ambient" aria-hidden />
            <div className="expanded-viz-bg" aria-hidden>
              <AudioVisualizer playing={playing} mode={viz} native={isNativeDesktop} quality={visualizerQuality} fps={visualizerFps} />
            </div>
            <Particles className="expanded-particles" density={56} />
            <div className="expanded-grain" aria-hidden />

            <header className="expanded-top">
              <HintTooltip label="Close (Esc)" side="bottom">
                <button className="icon-btn expanded-close" onClick={() => setExpanded(false)} aria-label="Close full-screen player">
                  <Minimize2 size={20} />
                </button>
              </HintTooltip>
              <div className="expanded-top-center">
                <span className="eyebrow">NOW PLAYING · FULL SCREEN</span>
                <small>{isNativeDesktop ? "Local audio · device file" : "Browser preview"}</small>
              </div>
              <div className="expanded-top-actions">
                <HintTooltip label="Equalizer" side="bottom">
                  <button
                    className={`icon-btn ${equalizerEnabled ? "icon-btn-active" : ""}`}
                    onClick={() => setEqualizerEnabled(!equalizerEnabled)}
                    aria-label="Toggle equalizer"
                    aria-pressed={equalizerEnabled}
                  >
                    <SlidersHorizontal size={17} />
                  </button>
                </HintTooltip>
                <HintTooltip label="Listening insights" side="bottom">
                  <button className="icon-btn" onClick={openStats} aria-label="Listening insights">
                    <BarChart3 size={17} />
                  </button>
                </HintTooltip>
                <HintTooltip label="Zen mode (Z)" side="bottom">
                  <button className="icon-btn zen-entry" onClick={toggleZenMode} aria-label="Enter zen mode">
                    <Feather size={17} strokeWidth={1.9} />
                  </button>
                </HintTooltip>
                <SleepTimer
                  direction="down"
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
                <h1 title={track.title}>{track.title}</h1>
                <p className="expanded-reciter">{track.reciter} <span>·</span> {track.album}</p>

                <div className="seek-bar expanded-seek">
                  <input
                    ref={expandedSeekRef}
                    aria-label="Playback position"
                    type="range"
                    min={0} step={0.01}
                    max={track.duration || 1}
                    defaultValue={Math.min(elapsed, track.duration || 0)}
                    onChange={(e) => {
                      const seconds = Number(e.target.value);
                      scrubTo(seconds);
                      seek(seconds);
                    }}
                    style={{ "--range-fill": "0%" } as CSSProperties}
                  />
                  <div className="seek-times">
                    <span>{formatTime(elapsed)}</span>
                    <span>{formatTime(track.duration)}</span>
                  </div>
                </div>

                <div className="transport expanded-transport">
                  <HintTooltip label="Shuffle" side="top">
                    <button className={`transport-btn mode-button ${shuffle ? "mode-active" : ""}`} onClick={toggleShuffle} aria-label="Shuffle" aria-pressed={shuffle}>
                      <Shuffle size={19} />
                    </button>
                  </HintTooltip>
                  <HintTooltip label="Previous" side="top">
                    <button className="transport-btn" onClick={previous} aria-label="Previous">
                      <SkipBack size={24} fill="currentColor" />
                    </button>
                  </HintTooltip>
                  <MagneticButton className="transport-play transport-play-xl" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
                    {playing ? <Pause size={30} fill="currentColor" /> : <Play size={30} fill="currentColor" />}
                  </MagneticButton>
                  <HintTooltip label="Next" side="top">
                    <button className="transport-btn" onClick={next} aria-label="Next">
                      <SkipForward size={24} fill="currentColor" />
                    </button>
                  </HintTooltip>
                  <HintTooltip label={`Repeat: ${repeatMode}`} side="top">
                    <button
                      className={`transport-btn mode-button ${repeatMode !== "off" ? "mode-active" : ""}`}
                      onClick={cycleRepeat}
                      aria-label={`Repeat ${repeatMode}`}
                      aria-pressed={repeatMode !== "off"}
                    >
                      <Repeat2 size={19} />
                      {repeatMode === "one" && <small style={{ fontSize: 10 }}>1</small>}
                    </button>
                  </HintTooltip>
                </div>

                <div className="expanded-subactions">
                  <HintTooltip label="Favorite" side="top">
                    <button
                      className={`tool-btn ${favorite ? "is-favorite" : ""}`}
                      onClick={() => toggleFavorite(track.id)}
                      aria-label="Toggle favorite"
                      aria-pressed={favorite}
                    >
                      <Heart size={18} fill={favorite ? "currentColor" : "none"} />
                    </button>
                  </HintTooltip>
                  <span className="speed-wrap" title="Playback speed">
                    <Gauge size={16} aria-hidden />
                    <Select
                      compact
                      ariaLabel="Playback speed"
                      value={String(speed)}
                      onValueChange={(v) => setSpeed(Number(v))}
                      options={[
                        { value: "0.25", label: "0.25×" },
                        { value: "0.5", label: "0.5×" },
                        { value: "0.75", label: "0.75×" },
                        { value: "0.8", label: "0.8×" },
                        { value: "1", label: "1×" },
                        { value: "1.1", label: "1.1×" },
                        { value: "1.25", label: "1.25×" },
                        { value: "1.5", label: "1.5×" },
                        { value: "1.75", label: "1.75×" },
                        { value: "2", label: "2×" },
                      ]}
                    />
                  </span>
                  <span className="speed-wrap" title="Visualizer style">
                    <Waves size={16} aria-hidden />
                    <Select
                      compact
                      ariaLabel="Visualizer style"
                      value={viz}
                      onValueChange={(v) => setViz(v)}
                      options={[...VISUALIZER_OPTIONS]}
                    />
                  </span>
                  <div className="expanded-volume" aria-hidden={false}>
                    {volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
                    <input
                      aria-label="Volume"
                      type="range"
                      min={0} step={0.01}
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
