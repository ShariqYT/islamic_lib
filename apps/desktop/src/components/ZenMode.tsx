import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronDown,
  Heart,
  ListMusic,
  MoonStar,
  Pause,
  Play,
  Repeat2,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Waves,
  X,
} from "lucide-react";
import { formatTime } from "../lib/format";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";
import { useLiveProgress } from "../lib/liveProgress";
import { Artwork } from "./Artwork";
import { AudioVisualizer } from "./AudioVisualizer";
import { VISUALIZER_MODES } from "../lib/visualizer";
import { SleepTimer } from "./SleepTimer";
import { EqDialog } from "./EqDialog";
import { Particles } from "./Particles";
import { HintTooltip } from "./ui/tooltip";

function seek(seconds: number) {
  if (isNativeDesktop)
    window.dispatchEvent(new CustomEvent("nasheed-seek", { detail: seconds }));
  else usePlayer.setState({ elapsed: seconds, elapsedFloat: seconds });
}

/**
 * Zen Mode — immersive, distraction-free listening.
 * A full-screen canvas: breathing artwork, ambient light drawn from the
 * accent colour, live visualizer, and nothing else. All chrome fades away
 * after a few idle seconds; press Z / Esc or click the veil button to exit.
 */
export function ZenMode() {
  const zenMode = usePlayer((s) => s.zenMode);
  const toggleZenMode = usePlayer((s) => s.toggleZenMode);
  const setExpanded = usePlayer((s) => s.setExpanded);
  const currentId = usePlayer((s) => s.currentId);
  const playing = usePlayer((s) => s.playing);
  const elapsed = usePlayer((s) => s.elapsed);
  const shuffle = usePlayer((s) => s.shuffle);
  const toggleShuffle = usePlayer((s) => s.toggleShuffle);
  const repeatMode = usePlayer((s) => s.repeatMode);
  const cycleRepeat = usePlayer((s) => s.cycleRepeat);
  const favorites = usePlayer((s) => s.favorites);
  const toggleFavorite = usePlayer((s) => s.toggleFavorite);
  const viz = usePlayer((s) => s.viz);
  const setViz = usePlayer((s) => s.setViz);
  const visualizerQuality = usePlayer((s) => s.visualizerQuality);
  const visualizerFps = usePlayer((s) => s.visualizerFps);
  const toggle = usePlayer((s) => s.toggle);
  const next = usePlayer((s) => s.next);
  const previous = usePlayer((s) => s.previous);
  const setQueueOpen = usePlayer((s) => s.setQueueOpen);
  const equalizerEnabled = usePlayer((s) => s.equalizerEnabled);
  const [eqOpen, setEqOpen] = useState(false);
  const allTracks = usePlayer((s) => s.tracks);
  const track = allTracks.find((item) => item.id === currentId) ?? null;

  const [idle, setIdle] = useState(false);
  const idleTimer = useRef<number | null>(null);
  const poke = useCallback(() => {
    setIdle(false);
    if (idleTimer.current) window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setIdle(true), 2600);
  }, []);

  useEffect(() => {
    if (!zenMode) {
      setIdle(false);
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
      return;
    }
    poke();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key.toLowerCase() === "z") {
        e.preventDefault();
        toggleZenMode();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
    };
  }, [zenMode, poke, toggleZenMode]);

  const duration = track?.duration ?? 0;
  const seekRef = useRef<HTMLInputElement | null>(null);
  const { scrubTo } = useLiveProgress(duration, (_seconds, pct) => {
    const input = seekRef.current;
    if (!input) return;
    input.style.setProperty("--range-fill", `${pct}%`);
    const bufferedSecs = usePlayer.getState().buffered;
    input.style.setProperty("--range-buffered", `${duration > 0 ? Math.min(100, (bufferedSecs / duration) * 100) : 0}%`);
    if (document.activeElement !== input) {
      input.value = String(Math.min(Math.floor((pct / 100) * duration), duration));
    }
  });
  const favorite = track ? favorites.includes(track.id) : false;
  const cycleViz = () => {
    const index = VISUALIZER_MODES.indexOf(viz as (typeof VISUALIZER_MODES)[number]);
    setViz(VISUALIZER_MODES[(index + 1) % VISUALIZER_MODES.length]!);
  };
  const openQueue = () => {
    setExpanded(true);
    setQueueOpen(true);
    toggleZenMode();
  };

  return (
    <AnimatePresence>
      {zenMode && (
        <motion.div
          className={`zen ${idle ? "zen-idle" : ""}`}
          key="zen"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: [0.32, 0.72, 0, 1] }}
          onMouseMove={poke}
          onTouchStart={poke}
        >
          <div className="zen-aura zen-aura-a" />
          <div className="zen-aura zen-aura-b" />
          <div className="zen-viz-bg" aria-hidden="true">
            <AudioVisualizer
              playing={playing}
              mode={viz}
              native={isNativeDesktop}
              quality={visualizerQuality}
              fps={visualizerFps}
            />
          </div>
          <Particles className="zen-particles" density={72} />
          <div className="zen-grain" />

          <HintTooltip label="Exit zen mode (Z)" side="left">
            <button
              className="zen-exit"
              onClick={toggleZenMode}
              aria-label="Exit zen mode"
            >
              <X size={18} />
            </button>
          </HintTooltip>

          <div className="zen-content">
            <div className="zen-art-wrap">
              {track ? (
                <div className="zen-breathing">
                  <Artwork track={track} size="large" className="zen-art" />
                </div>
              ) : (
                <div className="zen-breathing">
                  <MoonStar size={72} strokeWidth={1.1} className="zen-moon" />
                </div>
              )}
              <div className="zen-halo" />
            </div>

            <div className="zen-meta">
              <span className="zen-album">{track?.album ?? "IslamicLib"}</span>
              <h1 className="zen-title" title={track?.title}>{track?.title ?? "Silence"}</h1>
              <p className="zen-artist">{track?.reciter ?? "Choose a recording to begin"}</p>
            </div>

            <div className="zen-progress">
              <input
                ref={seekRef}
                className="zen-seek"
                type="range"
                min={0}
                max={duration || 1}
                defaultValue={Math.min(elapsed, duration)}
                onChange={(e) => {
                  const seconds = Number(e.target.value);
                  scrubTo(seconds);
                  seek(seconds);
                }}
                aria-label="Seek"
                style={{ "--range-fill": "0%" } as React.CSSProperties}
              />
              <div className="zen-times">
                <span>{formatTime(elapsed)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            <div className="zen-controls">
              <HintTooltip label="Shuffle" side="top">
                <button
                  className={`zen-tool ${shuffle ? "is-on" : ""}`}
                  onClick={toggleShuffle}
                  aria-label="Shuffle"
                  aria-pressed={shuffle}
                >
                  <Shuffle size={17} />
                </button>
              </HintTooltip>
              <HintTooltip label="Previous" side="top">
                <button className="zen-skip" onClick={previous} aria-label="Previous">
                  <SkipBack size={24} fill="currentColor" />
                </button>
              </HintTooltip>
              <HintTooltip label={playing ? "Pause (Space)" : "Play (Space)"} side="top">
                <button
                  className="zen-play"
                  onClick={toggle}
                  aria-label={playing ? "Pause" : "Play"}
                >
                  {playing ? <Pause size={30} fill="currentColor" /> : <Play size={30} fill="currentColor" className="zen-play-icon" />}
                </button>
              </HintTooltip>
              <HintTooltip label="Next" side="top">
                <button className="zen-skip" onClick={next} aria-label="Next">
                  <SkipForward size={24} fill="currentColor" />
                </button>
              </HintTooltip>
              <HintTooltip label={`Repeat: ${repeatMode}`} side="top">
                <button
                  className={`zen-tool ${repeatMode !== "off" ? "is-on" : ""}`}
                  onClick={cycleRepeat}
                  aria-label={`Repeat: ${repeatMode}`}
                  aria-pressed={repeatMode !== "off"}
                >
                  <Repeat2 size={17} />
                  {repeatMode === "one" && <em className="zen-repeat-one">1</em>}
                </button>
              </HintTooltip>
            </div>

            <div className="zen-tools">
              <HintTooltip label="Favorite" side="top">
                <button
                  className={`zen-tool ${favorite ? "is-love" : ""}`}
                  onClick={() => track && toggleFavorite(track.id)}
                  aria-label="Toggle favorite"
                  aria-pressed={favorite}
                >
                  <Heart size={17} fill={favorite ? "currentColor" : "none"} />
                </button>
              </HintTooltip>
              <HintTooltip label="Equalizer (E)" side="top">
                <button
                  className={`zen-tool ${equalizerEnabled ? "is-on" : ""}`}
                  onClick={() => setEqOpen(true)}
                  aria-label="Open equalizer"
                  aria-haspopup="dialog"
                  aria-pressed={equalizerEnabled}
                >
                  <SlidersHorizontal size={17} />
                </button>
              </HintTooltip>
              <HintTooltip label={`Visualizer: ${viz}`} side="top">
                <button
                  className="zen-tool"
                  onClick={cycleViz}
                  aria-label="Change visualizer"
                >
                  <Waves size={17} />
                </button>
              </HintTooltip>
              <HintTooltip label="Full player & queue" side="top">
                <button className="zen-tool" onClick={openQueue} aria-label="Open full player and queue">
                  <ListMusic size={17} />
                </button>
              </HintTooltip>
              <SleepTimer
                onExpire={() => {
                  if (isNativeDesktop)
                    window.dispatchEvent(new CustomEvent("nasheed-stop"));
                  usePlayer.setState({ playing: false });
                }}
              />
            </div>

            <div className="zen-hint">
              <ChevronDown size={13} /> Z or Esc to exit
            </div>
          </div>
        </motion.div>
      )}
      <EqDialog open={eqOpen} onClose={() => setEqOpen(false)} />
    </AnimatePresence>
  );
}
