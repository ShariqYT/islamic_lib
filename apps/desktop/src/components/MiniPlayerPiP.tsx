import { HearingVolumeIcon } from "./HearingProtection";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { getCurrentWindow, LogicalSize } from "@tauri-apps/api/window";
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
} from "lucide-react";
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
 * Supports both floating in-app PiP and native OS compact window docking.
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
  const visualizerQuality = usePlayer((s) => s.visualizerQuality);
  const visualizerFps = usePlayer((s) => s.visualizerFps);
  const powerMode = usePlayer((s) => s.powerMode);
  const tracks = usePlayer((s) => s.tracks);
  const queue = usePlayer((s) => s.queue);
  const removeQueued = usePlayer((s) => s.removeQueued);

  const [showQueue, setShowQueue] = useState(false);
  const [windowDocked, setWindowDocked] = useState(false);
  const savedBoundsRef = useRef<{ width: number; height: number; maximized: boolean } | null>(null);

  const track = tracks.find((t) => t.id === currentId) ?? tracks[0] ?? null;
  const isFav = track ? favorites.includes(track.id) : false;
  const queuedTracks = queue
    .map((id) => tracks.find((t) => t.id === id))
    .filter((t): t is Track => Boolean(t));

  const restoreNativeWindow = async () => {
    if (!isNativeDesktop || !savedBoundsRef.current) return;
    try {
      const win = getCurrentWindow();
      await win.setAlwaysOnTop(false);
      const prev = savedBoundsRef.current;
      savedBoundsRef.current = null;
      await win.setSize(new LogicalSize(prev.width, prev.height));
      if (prev.maximized) {
        await win.maximize();
      }
    } catch {
      /* ignore */
    }
    setWindowDocked(false);
  };

  const toggleCompactWindow = async () => {
    if (!isNativeDesktop) {
      setWindowDocked((d) => !d);
      return;
    }
    try {
      const win = getCurrentWindow();
      if (!windowDocked) {
        const isMax = await win.isMaximized();
        const factor = await win.scaleFactor();
        const phys = await win.innerSize();
        savedBoundsRef.current = {
          width: Math.max(960, Math.round(phys.width / factor)),
          height: Math.max(640, Math.round(phys.height / factor)),
          maximized: isMax,
        };
        if (isMax) await win.unmaximize();
        await win.setSize(new LogicalSize(390, 520));
        await win.setAlwaysOnTop(true);
        setWindowDocked(true);
      } else {
        await restoreNativeWindow();
      }
    } catch {
      setWindowDocked((d) => !d);
    }
  };

  useEffect(() => {
    if (!miniPlayer && windowDocked) {
      void restoreNativeWindow();
    }
  }, [miniPlayer, windowDocked]);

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
          drag={!windowDocked}
          dragMomentum={false}
          initial={
            powerMode === "power-saver"
              ? { opacity: 0 }
              : { opacity: 0, y: 48, scale: 0.92 }
          }
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={
            powerMode === "power-saver"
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
          <header className="wmp-mini-header" data-tauri-drag-region>
            <div className="wmp-mini-brand" data-tauri-drag-region>
              <img src="/brand/islamiclib-mark.svg" alt="" width={16} height={16} draggable={false} />
              <span>MINI PLAYER</span>
            </div>
            <div className="wmp-mini-head-actions">
              <HintTooltip
                label={
                  windowDocked
                    ? "Unpin compact window"
                    : "Dock as compact always-on-top window"
                }
                side="bottom"
              >
                <button
                  type="button"
                  className={`tool-btn wmp-head-btn ${windowDocked ? "active" : ""}`}
                  onClick={() => void toggleCompactWindow()}
                  aria-label="Toggle compact window mode"
                >
                  <Pin size={13} />
                </button>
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
                {powerMode !== "power-saver" && (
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
