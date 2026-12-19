import { HearingVolumeIcon } from "./HearingProtection";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Heart,
  ListOrdered,
  Maximize2,
  Pause,
  Pin,
  Play,
  Repeat2,
  Shuffle,
  SkipBack,
  SkipForward,
  X,
  Waves,
} from "lucide-react";
import { enterCompactWindow, restoreCompactWindow, type SavedWindow } from "../lib/compactWindow";
import { VISUALIZER_MODES } from "../lib/visualizer";
import { formatTime } from "../lib/format";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";
import { Artwork } from "./Artwork";
import { AudioVisualizer } from "./AudioVisualizer";
import { SeekBar } from "./SeekBar";
import { HintTooltip } from "./ui/tooltip";
import type { Track } from "../types";

function RangeStyle(value: number, max: number): CSSProperties {
  return { "--range-fill": `${max > 0 ? (value / max) * 100 : 0}%` } as CSSProperties;
}

/**
 * Windows Media Player style Compact / Picture-in-Picture Mini Player.
 * On desktop the main native window becomes compact; browser preview uses an in-app overlay.
 */
export function MiniPlayerPiP() {
  const miniPlayer = usePlayer((s) => s.miniPlayer);
  const setMiniPlayer = usePlayer((s) => s.setMiniPlayer);
  const currentId = usePlayer((s) => s.currentId);
  const playing = usePlayer((s) => s.playing);
  const elapsed = usePlayer((s) => s.elapsed);
  const volume = usePlayer((s) => s.volume);
  const setVolume = usePlayer((s) => s.setVolume);
  const speed = usePlayer((s) => s.speed);
  const setSpeed = usePlayer((s) => s.setSpeed);
  const shuffle = usePlayer((s) => s.shuffle);
  const toggleShuffle = usePlayer((s) => s.toggleShuffle);
  const repeatMode = usePlayer((s) => s.repeatMode);
  const cycleRepeat = usePlayer((s) => s.cycleRepeat);
  const favorites = usePlayer((s) => s.favorites);
  const toggleFavorite = usePlayer((s) => s.toggleFavorite);
  const toggle = usePlayer((s) => s.toggle);
  const next = usePlayer((s) => s.next);
  const previous = usePlayer((s) => s.previous);
  const viz = usePlayer((s) => s.viz);
  const setViz = usePlayer((s) => s.setViz);
  const visualizerQuality = usePlayer((s) => s.visualizerQuality);
  const visualizerFps = usePlayer((s) => s.visualizerFps);
  const powerMode = usePlayer((s) => s.powerMode);
  const tracks = usePlayer((s) => s.tracks);
  const currentSnapshot = usePlayer((s) => s.trackSnapshots[s.currentId]);
  const queue = usePlayer((s) => s.queue);
  const removeQueued = usePlayer((s) => s.removeQueued);

  const [showQueue, setShowQueue] = useState(false);
  const [windowDocked, setWindowDocked] = useState(false);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);
  const savedBoundsRef = useRef<SavedWindow | null>(null);
  const pinRef = useRef(false);
  const transitionRef = useRef<Promise<void>>(Promise.resolve());
  const dragControls = useDragControls();

  const track = tracks.find((t) => t.id === currentId) ?? currentSnapshot ?? null;
  const isFav = track ? favorites.includes(track.id) : false;
  const queuedTracks = queue
    .map((id) => tracks.find((t) => t.id === id))
    .filter((t): t is Track => Boolean(t));

  // Serialize transitions: a quick P / Escape during an OS resize must not
  // leave the app stranded in a small window or overwrite its saved bounds.
  useEffect(() => {
    if (!isNativeDesktop) return;
    transitionRef.current = transitionRef.current.then(async () => {
      const win = getCurrentWindow();
      if (miniPlayer && !savedBoundsRef.current) {
        try {
          savedBoundsRef.current = await enterCompactWindow(win);
          pinRef.current = true;
          setAlwaysOnTop(true);
          setWindowDocked(true);
        } catch (error) {
          console.error("Could not open compact player", error);
          window.dispatchEvent(new CustomEvent("nasheed-toast", { detail: error instanceof Error && error.message.startsWith("Exit full screen") ? error.message : "Could not open compact player. Please try again." }));
          setMiniPlayer(false);
        }
      } else if (!miniPlayer && savedBoundsRef.current) {
        try {
          await restoreCompactWindow(win, savedBoundsRef.current);
          savedBoundsRef.current = null;
          setWindowDocked(false);
          pinRef.current = false;
          setAlwaysOnTop(false);
        } catch (error) {
          console.error("Could not restore full player", error);
          window.dispatchEvent(new CustomEvent("nasheed-toast", { detail: "Could not restore the full window. Please try again." }));
          setMiniPlayer(true);
        }
      }
    });
  }, [miniPlayer, setMiniPlayer]);

  const toggleAlwaysOnTop = () => {
    if (!isNativeDesktop || !windowDocked) return;
    transitionRef.current = transitionRef.current.then(async () => {
      if (!savedBoundsRef.current) return;
      try {
        const next = !pinRef.current;
        await getCurrentWindow().setAlwaysOnTop(next);
        pinRef.current = next;
        setAlwaysOnTop(next);
      } catch (error) {
        console.error("Could not change compact player pin", error);
        window.dispatchEvent(new CustomEvent("nasheed-toast", { detail: "Could not change always-on-top mode." }));
      }
    });
  };

  useEffect(() => {
    if (!miniPlayer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMiniPlayer(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [miniPlayer, setMiniPlayer]);

  const cycleSpeed = () => {
    const steps = [0.75, 1, 1.25, 1.5, 2, 0.5];
    const idx = steps.findIndex((s) => Math.abs(s - speed) < 0.02);
    const nextSpeed = steps[(idx + 1) % steps.length] ?? 1;
    setSpeed(nextSpeed);
  };

  return (
    <AnimatePresence>
      {miniPlayer && (
        <motion.aside
          key="mini-player-pip"
          className={`wmp-mini-player ${windowDocked ? "wmp-mini-docked" : ""}`}
          drag={!isNativeDesktop}
          dragListener={false}
          dragControls={dragControls}
          dragMomentum={false}
          initial={
            powerMode === "power-saver" || isNativeDesktop
              ? { opacity: 0 }
              : { opacity: 0, y: 48, scale: 0.92 }
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            powerMode === "power-saver" || isNativeDesktop
              ? { opacity: 0 }
              : { opacity: 0, y: 40, scale: 0.92 }
          }
          transition={
            powerMode === "power-saver"
              ? { duration: 0 }
              : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
          }
          aria-label="Compact Mini Player"
        >
          <header
            className="wmp-mini-header"
            data-tauri-drag-region
            onMouseDown={(event) => { if (isNativeDesktop && event.detail > 1) event.stopPropagation(); }}
            onPointerDown={(event) => { if (!isNativeDesktop && event.button === 0 && event.target instanceof Element && !event.target.closest("button")) dragControls.start(event); }}
          >
            <div className="wmp-mini-brand" data-tauri-drag-region>
              <img src="/brand/islamiclib-mark.svg" alt="" width={16} height={16} draggable={false} data-tauri-drag-region />
              <span data-tauri-drag-region>MINI PLAYER</span>
            </div>
            <div className="wmp-mini-head-actions">
              {isNativeDesktop && <HintTooltip label={alwaysOnTop ? "Unpin from top" : "Keep above other windows"} side="bottom">
                <button
                  type="button"
                  className={`tool-btn wmp-head-btn ${alwaysOnTop ? "active" : ""}`}
                  onClick={() => void toggleAlwaysOnTop()}
                  aria-label="Always on top"
                  aria-pressed={alwaysOnTop}
                  disabled={!windowDocked}
                >
                  <Pin size={13} />
                </button>
              </HintTooltip>}
              <HintTooltip label={`Visualizer: ${viz}`} side="bottom">
                <button type="button" className="tool-btn wmp-head-btn" aria-label={`Change visualizer: ${viz}`} onClick={() => {
                  const index = VISUALIZER_MODES.indexOf(viz as (typeof VISUALIZER_MODES)[number]);
                  setViz(VISUALIZER_MODES[(index + 1) % VISUALIZER_MODES.length]!);
                }}><Waves size={14} /></button>
              </HintTooltip>
              <HintTooltip label="Toggle Up Next queue" side="bottom">
                <button
                  type="button"
                  className={`tool-btn wmp-head-btn ${showQueue ? "active" : ""}`}
                  onClick={() => setShowQueue((v) => !v)}
                  aria-label="Toggle mini queue"
                >
                  <ListOrdered size={14} />
                </button>
              </HintTooltip>
              <HintTooltip label="Restore full player (P or Esc)" side="bottom">
                <button
                  type="button"
                  className="tool-btn wmp-head-btn wmp-restore-btn"
                  onClick={() => setMiniPlayer(false)}
                  aria-label="Restore full player"
                >
                  <Maximize2 size={13} />
                </button>
              </HintTooltip>
            </div>
          </header>

          {track ? (
            <>
              <div className="wmp-mini-stage">
                <Artwork track={track} size="large" className="wmp-mini-art" />
                {powerMode !== "power-saver" && viz !== "None" && (
                  <div className="wmp-mini-viz">
                    <AudioVisualizer
                      playing={playing}
                      mode={viz}
                      native={isNativeDesktop}
                      quality={visualizerQuality}
                      fps={visualizerFps}
                    />
                  </div>
                )}
                <div className="wmp-mini-overlay-badges">
                  <button
                    type="button"
                    className="wmp-speed-pill"
                    onClick={cycleSpeed}
                    title="Click to cycle playback speed"
                  >
                    {speed}×
                  </button>
                  <button
                    type="button"
                    className={`tool-btn wmp-fav-btn ${isFav ? "is-favorite" : ""}`}
                    onClick={() => toggleFavorite(track.id)}
                    aria-label={isFav ? "Remove from favorites" : "Add to favorites"}
                  >
                    <Heart size={14} fill={isFav ? "currentColor" : "none"} />
                  </button>
                </div>
              </div>

              <div className="wmp-mini-meta">
                <strong title={track.title}>{track.title}</strong>
                <span>
                  {track.reciter}
                  {track.album ? ` · ${track.album}` : ""}
                </span>
              </div>

              <div className="wmp-mini-seek">
                <SeekBar
                  duration={track.duration}
                  ariaLabel="Mini player playback position"
                />
                <div className="seek-times">
                  <span>{formatTime(elapsed)}</span>
                  <span>{formatTime(track.duration)}</span>
                </div>
              </div>

              <div className="wmp-mini-transport">
                <button
                  type="button"
                  className={`transport-btn mode-button ${shuffle ? "mode-active" : ""}`}
                  onClick={toggleShuffle}
                  aria-label="Shuffle"
                >
                  <Shuffle size={15} />
                </button>
                <button
                  type="button"
                  className="transport-btn"
                  onClick={previous}
                  aria-label="Previous"
                >
                  <SkipBack size={18} fill="currentColor" />
                </button>
                <button
                  type="button"
                  className="bp-play wmp-play-btn"
                  onClick={toggle}
                  aria-label={playing ? "Pause" : "Play"}
                >
                  {playing ? (
                    <Pause size={20} fill="currentColor" />
                  ) : (
                    <Play size={20} fill="currentColor" className="bp-play-icon" />
                  )}
                </button>
                <button
                  type="button"
                  className="transport-btn"
                  onClick={next}
                  aria-label="Next"
                >
                  <SkipForward size={18} fill="currentColor" />
                </button>
                <button
                  type="button"
                  className={`transport-btn mode-button ${repeatMode !== "off" ? "mode-active" : ""}`}
                  onClick={cycleRepeat}
                  aria-label={`Repeat ${repeatMode}`}
                >
                  <Repeat2 size={15} />
                  {repeatMode === "one" && <small className="bp-repeat-one">1</small>}
                </button>
              </div>

              <div
                className="wmp-mini-volume"
                    data-hearing-volume="wmp-mini-volume"
                onWheel={(e) => {
                  e.preventDefault();
                  const delta = e.deltaY < 0 ? 1 : -1;
                  setVolume(Math.round(volume) + delta);
                }}
              >
                <HearingVolumeIcon volume={volume} size={14} />
                <input
                  type="range"
                  aria-label="Volume"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(volume)}
                  onChange={(e) => setVolume(Math.round(Number(e.target.value)))}
                  style={RangeStyle(Math.round(volume), 100)}
                />
                <span className="vol-value">{Math.round(volume)}%</span>
              </div>

              {showQueue && (
                <div className="wmp-mini-queue">
                  <div className="wmp-mini-queue-head">
                    <span>UP NEXT ({queuedTracks.length})</span>
                  </div>
                  <div className="wmp-mini-queue-list">
                    {queuedTracks.map((qt, idx) => (
                      <div
                        key={`${qt.id}-${idx}`}
                        className={`wmp-mini-q-row ${qt.id === currentId ? "is-active" : ""}`}
                        onClick={() => usePlayer.getState().playQueued(qt.id)}
                      >
                        <span className="wmp-mini-q-title">{qt.title}</span>
                        <button
                          type="button"
                          className="tool-btn wmp-mini-q-del"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeQueued(qt.id);
                          }}
                          aria-label={`Remove ${qt.title} from queue`}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="wmp-mini-empty">
              <p>No recording selected.</p>
            </div>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
