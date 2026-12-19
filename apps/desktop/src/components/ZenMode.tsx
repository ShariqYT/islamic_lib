import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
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
import { getCurrentWindow } from "@tauri-apps/api/window";
import { createZenFullscreenController } from "../lib/zenFullscreen";
import { refreshWindowState, reapplyWindowEffects } from "../services/windowState";
import { formatTime } from "../lib/format";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";
import { SeekBar } from "./SeekBar";
import { Artwork } from "./Artwork";
import { AudioVisualizer } from "./AudioVisualizer";
import { VISUALIZER_MODES } from "../lib/visualizer";
import { SleepTimer } from "./SleepTimer";
import { EqDialog } from "./EqDialog";
import { HintTooltip } from "./ui/tooltip";


/**
 * Zen Mode — immersive, distraction-free listening.
 * A calm, artwork-led listening space with a live visualizer.
 * Secondary chrome fades after a few idle seconds; Z / Esc exits.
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
  const powerMode = usePlayer((s) => s.powerMode);
  const expanded = usePlayer((s) => s.expanded);
  const reducedMotion = useReducedMotion();
  const quietMotion = powerMode === "power-saver" || !!reducedMotion;
  const toggle = usePlayer((s) => s.toggle);
  const next = usePlayer((s) => s.next);
  const previous = usePlayer((s) => s.previous);
  const setQueueOpen = usePlayer((s) => s.setQueueOpen);
  const equalizerEnabled = usePlayer((s) => s.equalizerEnabled);
  const [eqOpen, setEqOpen] = useState(false);
  const allTracks = usePlayer((s) => s.tracks);
  const track = allTracks.find((item) => item.id === currentId) ?? null;

  const originRef = useRef({ x: 0, y: 0, scaleX: .94, scaleY: .94 });
  const sourceRef = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  if (zenMode && !wasOpen.current) {
    const source = document.querySelector<HTMLElement>(expanded ? ".zen-entry" : ".bp-more");
    const rect = source?.getBoundingClientRect();
    sourceRef.current = source ?? null;
    originRef.current = rect && rect.width && rect.height ? {
      x: rect.left + rect.width / 2 - window.innerWidth / 2,
      y: rect.top + rect.height / 2 - window.innerHeight / 2,
      scaleX: rect.width / window.innerWidth,
      scaleY: rect.height / window.innerHeight,
    } : { x: 0, y: 0, scaleX: .94, scaleY: .94 };
  }
  wasOpen.current = zenMode;
  const closeZen = () => {
    toggleZenMode();
    sourceRef.current?.focus();
  };

  const fullscreenController = useRef<ReturnType<typeof createZenFullscreenController> | null>(null);
  useEffect(() => {
    if (!isNativeDesktop) return;
    if (!fullscreenController.current) {
      fullscreenController.current = createZenFullscreenController(getCurrentWindow(), async () => {
        await refreshWindowState();
        await reapplyWindowEffects();
      }, (error) => {
        console.warn("[IslamicLib] Zen fullscreen unavailable", error);
        window.dispatchEvent(new CustomEvent("nasheed-toast", { detail: "Could not change fullscreen mode. Zen remains available in this window." }));
      });
    }
    void fullscreenController.current(zenMode);
  }, [zenMode]);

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
      if (e.defaultPrevented || document.querySelector('.app-modal[role="dialog"]') ||
          (e.target instanceof Element && e.target.closest('[role="dialog"], [role="menu"]'))) return;
      if (e.key === "Escape" || e.key.toLowerCase() === "z") {
        e.preventDefault();
        toggleZenMode();
        sourceRef.current?.focus();
      } else {
        poke();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (idleTimer.current) window.clearTimeout(idleTimer.current);
    };
  }, [zenMode, poke, toggleZenMode]);

  const duration = track?.duration ?? 0;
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
          className={`zen ${idle ? "zen-idle" : ""} ${track?.artworkUrl ? "has-cover-art" : ""}`}
          key="zen"
          style={{ transformOrigin: "center center" }}
          initial={quietMotion ? false : { ...originRef.current, opacity: 1, borderRadius: 16 }}
          animate={{ x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1, borderRadius: 0 }}
          exit={quietMotion ? { opacity: 0, transition: { duration: 0 } } : {
            ...originRef.current, opacity: 0, borderRadius: 16,
            transition: { default: { type: "spring", stiffness: 210, damping: 22, mass: .9, delay: .08 }, opacity: { duration: .1, delay: .48 } },
          }}
          transition={quietMotion ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 20, mass: 1.1 }}
          onMouseMove={poke}
          onTouchStart={poke}
        >
          {track?.artworkUrl && <div className="zen-artwork-backdrop" aria-hidden="true"><img src={track.artworkUrl} alt="" draggable={false} /></div>}
          <div className="zen-aura zen-aura-a" />
          <div className="zen-aura zen-aura-b" />
          <div className="zen-grain" />

          <motion.div className="zen-foreground" initial={quietMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: quietMotion ? 0 : .08 } }}
            transition={{ duration: quietMotion ? 0 : .25, delay: quietMotion ? 0 : .24 }}>
          <div className="zen-header" aria-hidden="true">
            <span className="zen-header-mark"><MoonStar size={16} strokeWidth={1.6} /> Zen mode</span>
            <span className="zen-header-status"><span className={playing ? "is-playing" : ""} />{playing ? "Now playing" : "Paused"}</span>
          </div>
          <HintTooltip label="Exit zen mode (Z)" side="left">
            <button
              className="zen-exit"
              onClick={closeZen}
              aria-label="Exit zen mode"
            >
              <X size={18} />
            </button>
          </HintTooltip>

          <div className="zen-content">
            <div className="zen-stage">
            <div className="zen-art-wrap" data-playing={playing}>
              {track ? (
                <div className="zen-breathing">
                  <div className="playback-art-scale"><Artwork track={track} size="large" className="zen-art" /></div>
                </div>
              ) : (
                <div className="zen-breathing">
                  <MoonStar size={72} strokeWidth={1.1} className="zen-moon" />
                </div>
              )}
            </div>

            <div className="zen-listening">
            <div className="zen-meta">
              <span className="zen-album">{track?.album ?? "IslamicLib"}</span>
              <h1 className="zen-title" title={track?.title}>{track?.title ?? "Silence"}</h1>
              <p className="zen-artist">{track?.reciter ?? "Choose a recording to begin"}</p>
            </div>

            {viz !== "None" && <div className="zen-signal" aria-hidden="true">
              <div className="zen-signal-label"><span>Sound in motion</span><span>{viz}</span></div>
            <div className="zen-visualizer" aria-hidden="true">
              <AudioVisualizer playing={playing} mode={viz} native={isNativeDesktop} quality={visualizerQuality} fps={visualizerFps} />
            </div>
            </div>}
            <div className="zen-progress">
              <SeekBar duration={duration} ariaLabel="Seek" className="seekbar--zen" />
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

            </div>
            </div>
            <div className="zen-hint">
              <ChevronDown size={13} /> Z or Esc to exit
            </div>
          </div>
          </motion.div>
        </motion.div>
      )}
      <EqDialog open={eqOpen} onClose={() => setEqOpen(false)} />
    </AnimatePresence>
  );
}
