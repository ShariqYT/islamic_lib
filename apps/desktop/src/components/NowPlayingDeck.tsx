import { readArtworkColor } from "../lib/artworkColor";
import { HearingVolumeIcon } from "./HearingProtection";
import { AnimatedNumber } from './AnimatedNumber';
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BarChart3,
  AudioLines,
  Cast,
  ChevronDown,
  ChevronUp,
  Gauge,
  Heart,
  ListOrdered,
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
  X,
} from "lucide-react";
import { formatTime } from "../lib/format";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";
import { Artwork } from "./Artwork";
import { MagneticButton } from "@/components/ui/magnetic-button";
import { AudioVisualizer } from "./AudioVisualizer";
import { EqPanel } from "./EqPanel";
import { SleepTimer } from "./SleepTimer";
import { SeekBar, seekTo } from "./SeekBar";
import { VISUALIZER_OPTIONS } from "../lib/visualizer";
import { HintTooltip } from "./ui/tooltip";
import { Select } from "./ui/select";
import type { Track } from "../types";
import { getTrackLyrics } from "../services/api";
import { liveSeconds, useLiveProgress } from "../lib/liveProgress";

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
    powerMode = usePlayer((s) => s.powerMode),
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
  const [catalogLyricsState, setCatalogLyricsState] = useState<{ trackId: string; status: "loading" | "error" } | null>(null);
  const [lyricsRetryKey, setLyricsRetryKey] = useState(0);
  const isCatalogTrack = Boolean(track && (track.source === "online" || (track.source === "download" && track.slug)));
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
  const reducedMotion = useReducedMotion();
  const quietMotion = powerMode === "power-saver" || reducedMotion === true;
  // The mini player remains mounted behind this surface. Match its entire
  // rectangle, rather than just the expand button, in both directions.
  const launcher = document.querySelector<HTMLElement>(".bottom-player")?.getBoundingClientRect();
  const chromeHeight = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--chrome-h")) || 40;
  const stageHeight = Math.max(1, window.innerHeight - chromeHeight);
  const origin = launcher && launcher.width && launcher.height ? {
    x: launcher.left + launcher.width / 2 - window.innerWidth / 2,
    y: launcher.top + launcher.height / 2 - (chromeHeight + stageHeight / 2),
    scaleX: launcher.width / window.innerWidth,
    scaleY: launcher.height / stageHeight,
  } : { x: 0, y: stageHeight / 2, scaleX: 1, scaleY: .08 };

  useEffect(() => {
    if (!expanded || !isCatalogTrack || !track?.slug) {
      setCatalogLyricsState(null);
      return;
    }
    let cancelled = false;
    const trackId = track.id;
    setCatalogLyricsState({ trackId, status: "loading" });
    void getTrackLyrics(track.slug).then(({ lyrics }) => {
      if (cancelled || usePlayer.getState().currentId !== track.id) return;
      const latest = usePlayer.getState().tracks.find((item) => item.id === trackId);
      if (latest) usePlayer.getState().addOnlineTracks([{ ...latest, catalogLyrics: lyrics }]);
      setCatalogLyricsState(null);
    }).catch(() => {
      if (cancelled || usePlayer.getState().currentId !== trackId) return;
      setCatalogLyricsState({ trackId, status: "error" });
    });
    return () => { cancelled = true; };
  }, [expanded, isCatalogTrack, track?.id, track?.slug, track?.source, lyricsRetryKey]);

  return (
    <AnimatePresence>
      {expanded &&
        (track ? (
          <motion.div
            className={`expanded-stage ${track.artworkUrl ? "has-cover-art" : ""}`}
            key="expanded"
            style={{ transformOrigin: "center center" }}
            initial={quietMotion ? false : { ...origin, opacity: 1, borderRadius: 18 }}
            animate={{ x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1, borderRadius: 0 }}
            exit={quietMotion ? { opacity: 0, transition: { duration: 0 } } : {
              ...origin, opacity: 0, borderRadius: 18,
              transition: { default: { type: "spring", stiffness: 210, damping: 22, mass: .9, delay: .08 }, opacity: { duration: .1, delay: .48 } },
            }}
            transition={quietMotion ? { duration: 0 } : { type: "spring", stiffness: 110, damping: 19, mass: 1.15 }}
          >
            <div className="expanded-ambient" aria-hidden />
            {track.artworkUrl && <div className="expanded-artwork-backdrop" aria-hidden="true"><img src={track.artworkUrl} alt="" draggable={false} /></div>}
            {powerMode !== "power-saver" && (
              <div className="expanded-viz-bg" aria-hidden>
                <AudioVisualizer playing={playing} mode={viz} native={isNativeDesktop} quality={visualizerQuality} fps={visualizerFps} />
              </div>
            )}
            <div className="expanded-grain" aria-hidden />

            <motion.header className="expanded-top" initial={quietMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: quietMotion ? 0 : .08 } }}
              transition={{ duration: quietMotion ? 0 : .25, delay: quietMotion ? 0 : .28 }}>
              <HintTooltip label="Close (Esc)" side="bottom">
                <button className="icon-btn expanded-close" onClick={() => setExpanded(false)} aria-label="Close full-screen player">
                  <Minimize2 size={20} />
                </button>
              </HintTooltip>
              <div className="expanded-top-center">
                <span className="eyebrow">{playing ? "PLAYING" : "PAUSED"}</span>
                <small>{track.reciter}</small>
              </div>
              <div className="expanded-top-actions">
                <HintTooltip label="Connect, Cast & Audio Output (C)" side="bottom">
                  <button
                    className="icon-btn"
                    onClick={() => window.dispatchEvent(new CustomEvent("nasheed-toggle-connect"))}
                    aria-label="Connect, Cast & Audio Output"
                  >
                    <Cast size={17} />
                  </button>
                </HintTooltip>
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
            </motion.header>

            <motion.div className="expanded-body" initial={quietMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: quietMotion ? 0 : .08 } }}
              transition={{ duration: quietMotion ? 0 : .25, delay: quietMotion ? 0 : .28 }}>
              <div className="expanded-art-col">
                <div className="expanded-art-wrap" data-playing={playing}>
                  <div className="playback-art-scale"><Artwork track={track} size="large" className="expanded-art" /></div>
                  <span className="expanded-art-halo" aria-hidden />
                </div>
              <div className="expanded-detail">
                <span className="eyebrow">{track.album}</span>
                <h1 title={track.title}>{track.title}</h1>
                <p className="expanded-reciter">{track.reciter} <span>·</span> {track.album}</p>

                <div className="seek-bar expanded-seek">
                  <SeekBar duration={track.duration} ariaLabel="Playback position" className="seekbar--expanded" />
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
                  <div
                    className="expanded-volume"
                    data-hearing-volume="expanded-volume"
                    aria-hidden={false}
                    onWheel={(e) => {
                      e.preventDefault();
                      const delta = e.deltaY < 0 ? 1 : -1;
                      setVolume(Math.round(volume) + delta);
                    }}
                  >
                    <HearingVolumeIcon volume={volume} size={16} />
                    <input
                      aria-label="Volume"
                      type="range"
                      min={0}
                      step={1}
                      max={100}
                      value={Math.round(volume)}
                      onChange={(e) => setVolume(Math.round(Number(e.target.value)))}
                      style={RangeStyle(Math.round(volume), 100)}
                    />
                    <span className="vol-value">{Math.round(volume)}%</span>
                  </div>
                </div>

              </div>
              </div>
              <ExpandedTabs
                catalogLyricsState={catalogLyricsState}
                onRetryLyrics={() => setLyricsRetryKey((key) => key + 1)}
              />
            </motion.div>
          </motion.div>
        ) : null)}
    </AnimatePresence>
  );
}

/** Tabs inside the full-screen player: Lyrics · Queue · Equalizer. */
function ExpandedTabs({ catalogLyricsState, onRetryLyrics }: {
  catalogLyricsState: { trackId: string; status: "loading" | "error" } | null;
  onRetryLyrics: () => void;
}) {
  const setLyricsOpen = usePlayer((s) => s.setLyricsOpen);
  const queueOpen = usePlayer((s) => s.queueOpen);
  const setQueueOpen = usePlayer((s) => s.setQueueOpen);
  const setExpanded = usePlayer((s) => s.setExpanded);
  const setPage = usePlayer((s) => s.setPage);
  const currentId = usePlayer((s) => s.currentId);
  const allTracks = usePlayer((s) => s.tracks);
  const track = allTracks.find((item) => item.id === currentId) ?? null;
  const queue = usePlayer((s) => s.queue);
  const removeQueued = usePlayer((s) => s.removeQueued);
  const moveInQueue = usePlayer((s) => s.moveInQueue);
  const shuffleQueue = usePlayer((s) => s.shuffleQueue);
  const clearQueue = usePlayer((s) => s.clearQueue);
  const queued = queue
    .map((id) => allTracks.find((t) => t.id === id))
    .filter((t): t is Track => Boolean(t));
  const [eqTab, setEqTab] = useState(false);
  const elapsed = usePlayer((s) => s.elapsed);

  const active: "lyrics" | "queue" | "eq" = eqTab ? "eq" : queueOpen ? "queue" : "lyrics";

  return (
    <div className="expanded-tabs-wrap">
      <div className="expanded-tabs-bar">
        <div className="expanded-tabs" role="tablist" aria-label="Player panels">
          <button
            role="tab"
            aria-selected={active === "lyrics"}
            className={active === "lyrics" ? "active" : ""}
            onClick={() => {
              setEqTab(false);
              setLyricsOpen(true);
              setQueueOpen(false);
            }}
          >
            Lyrics
          </button>
          <button
            role="tab"
            aria-selected={active === "queue"}
            className={active === "queue" ? "active" : ""}
            onClick={() => {
              setEqTab(false);
              setQueueOpen(true);
              setLyricsOpen(false);
            }}
          >
            Queue (<AnimatedNumber value={queued.length}/>)
          </button>
          <button
            role="tab"
            aria-selected={active === "eq"}
            className={active === "eq" ? "active" : ""}
            onClick={() => {
              setEqTab(true);
              setLyricsOpen(false);
              setQueueOpen(false);
            }}
          >
            Equalizer
          </button>
        </div>

        {active === "queue" && (
          <div className="expanded-queue-toolbar">
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => {
                setExpanded(false);
                setPage("queue");
              }}
              title="Open dedicated Play Queue page"
            >
              <ListOrdered size={13} /> Manage Queue
            </button>
            {queued.length > 2 && (
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={shuffleQueue}
                title="Shuffle upcoming tracks"
              >
                <Shuffle size={13} /> Shuffle
              </button>
            )}
            {queued.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={clearQueue}
                title="Clear entire queue"
              >
                <Trash2 size={13} /> Clear
              </button>
            )}
          </div>
        )}
      </div>

      <div className="expanded-tab-panel" role="tabpanel">
        {active === "lyrics" && (track ? <Lyrics
          track={track}
          elapsed={elapsed}
          loading={Boolean(track.slug && catalogLyricsState?.trackId === track.id && catalogLyricsState.status === "loading")}
          loadError={catalogLyricsState?.trackId === track.id && catalogLyricsState.status === "error"}
          onRetry={onRetryLyrics}
        /> : null)}
        {active === "eq" && <EqPanel idSuffix="expanded" />}
        {active === "queue" && (
          <div className="deck-queue expanded-queue">
            {queued.length === 0 ? (
              <div className="deck-empty">Your queue is empty.</div>
            ) : (
              queued.map((t, i) => (
                <div
                  key={`${t.id}-${i}`}
                  className={`queue-row ${t.id === currentId ? "queue-active" : ""}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => usePlayer.getState().playQueued(t.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      usePlayer.getState().playQueued(t.id);
                    }
                  }}
                >
                  <span className="q-index">
                    {t.id === currentId ? (
                      <span className="playing-bars">
                        <i />
                        <i />
                        <i />
                      </span>
                    ) : (
                      String(i + 1).padStart(2, "0")
                    )}
                  </span>
                  <div className="q-art">
                    <Artwork track={t} />
                  </div>
                  <div className="q-meta">
                    <b>{t.title}</b>
                    <small>{t.reciter}</small>
                  </div>
                  <span className="q-time">{formatTime(t.duration)}</span>
                  <div
                    className="q-row-actions"
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="tool-btn q-action-btn"
                      disabled={i === 0}
                      title="Move up in queue"
                      aria-label={`Move ${t.title} up`}
                      onClick={() => moveInQueue(i, i - 1)}
                    >
                      <ChevronUp size={13} />
                    </button>
                    <button
                      type="button"
                      className="tool-btn q-action-btn"
                      disabled={i === queued.length - 1}
                      title="Move down in queue"
                      aria-label={`Move ${t.title} down`}
                      onClick={() => moveInQueue(i, i + 1)}
                    >
                      <ChevronDown size={13} />
                    </button>
                    <button
                      type="button"
                      className="tool-btn q-action-btn q-remove-btn"
                      title="Remove from queue"
                      aria-label={`Remove ${t.title} from queue`}
                      onClick={() => removeQueued(t.id)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Lyrics({ track, elapsed, loading, loadError, onRetry }: { track: Track; elapsed: number; loading: boolean; loadError: boolean; onRetry: () => void }) {
  const [showTranslation, setShowTranslation] = useState(false);
  const [coverColor, setCoverColor] = useState<{ src: string; color: string } | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (track.artworkUrl) void readArtworkColor(track.artworkUrl).then((color) => {
      if (!cancelled) setCoverColor(color ? { src: track.artworkUrl!, color } : null);
    });
    else setCoverColor(null);
    return () => { cancelled = true; };
  }, [track.artworkUrl]);
  const lyricColorStyle = coverColor && coverColor.src === track.artworkUrl
    ? { "--lyric-accent": coverColor.color } as CSSProperties : undefined;
  const activeLineRef = useRef<HTMLDivElement>(null);
  const scrolledAt = useRef(0);
  const localLines = (track.lyrics ?? "").trim().split(/\r?\n/).filter((line) => line.trim()).map((line) => {
    const m = line.match(/^\[(\d{1,2}):(\d{2}(?:\.\d+)?)\](.*)$/);
    return { time: m ? Number(m[1]) * 60 + Number(m[2]) : null, text: m ? m[3]!.trim() : line.trim() };
  });
  const catalogLines = track.catalogLyrics?.lines ?? [];
  const syncedLines = catalogLines.length ? catalogLines : localLines.map((line) => ({ startMs: line.time === null ? Number.POSITIVE_INFINITY : line.time * 1000 }));
  const [currentLine, setCurrentLine] = useState(-1);
  const updateProgress = (seconds: number) => {
    const index = syncedLines.reduce((last, line, i) => line.startMs <= seconds * 1000 ? i : last, -1);
    if (index !== currentLine) {
      setCurrentLine(index);
      return;
    }
    const activeLine = syncedLines[index];
    const nextLine = syncedLines[index + 1];
    const end = nextLine?.startMs ?? track.duration * 1000;
    const duration = activeLine ? end - activeLine.startMs : 0;
    const progress = duration > 0 && activeLine ? Math.max(0, Math.min(1, (seconds * 1000 - activeLine.startMs) / duration)) : 0;
    activeLineRef.current?.style.setProperty("--lyric-progress", `${progress * 100}%`);
  };
  useLiveProgress(track.duration, updateProgress);
  // Once React moves the ref to a new line, paint from the audio clock rather
  // than the whole-second store value (which causes pause/resume jumps).
  useEffect(() => { updateProgress(track.duration > 0 ? liveSeconds(track.duration) : elapsed); }, [track.id, track.duration, track.lyrics, track.catalogLyrics, currentLine, showTranslation]);
  useEffect(() => { setShowTranslation(false); }, [track.id]);
  useEffect(() => {
    const line = activeLineRef.current;
    const scroller = line?.closest<HTMLElement>(".expanded-tab-panel");
    if (!line || !scroller || Date.now() - scrolledAt.current < 4000) return;
    const top = scroller.scrollTop + line.getBoundingClientRect().top - scroller.getBoundingClientRect().top - (scroller.clientHeight - line.offsetHeight) / 2;
    scroller.scrollTo({ top: Math.max(0, top), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [track.id, currentLine]);
  const isCatalogTrack = track.source === "online" || (track.source === "download" && Boolean(track.slug));
  if (loading) return (
    <div className="lyrics-panel">
      <span className="overline">CATALOG LYRICS</span>
      <p>Loading published lyrics…</p>
    </div>
  );
  if (loadError) return (
    <div className="lyrics-panel">
      <span className="overline">LYRICS UNAVAILABLE</span>
      <p>Catalog lyrics could not be loaded. Check your connection and try again.</p>
      <button className="text-button" type="button" onClick={onRetry}>Retry lyrics</button>
    </div>
  );
  const catalog = track.catalogLyrics;
  if (catalog) {
    const synced = catalog.lines ?? [];
    if (synced.length) return (
      <div style={lyricColorStyle} className="lyrics-panel expanded-lyrics catalog-live-lyrics" onWheel={() => { scrolledAt.current = Date.now(); }} onTouchMove={() => { scrolledAt.current = Date.now(); }} onPointerDown={() => { scrolledAt.current = Date.now(); }}>
        <span className="overline">{catalog.language ? `LYRICS · ${catalog.language}` : "LYRICS"}</span>
        {(catalog.unsyncedTranslation || synced.some((line) => line.translation)) && <label>Language <select value={showTranslation ? "translation" : "original"} onChange={(event) => setShowTranslation(event.target.value === "translation")}><option value="original">Original</option><option value="translation">{catalog.translationLanguage || "Translation"}</option></select></label>}
        {synced.map((line, index) => (
          <div key={`${index}-${line.startMs}`} ref={index === currentLine ? activeLineRef : undefined} className={`catalog-lyric-line ${index === currentLine ? "lyric-current" : index < currentLine ? "lyric-past" : index === currentLine + 1 ? "lyric-next" : ""}`} dir="auto" aria-current={index === currentLine ? "time" : undefined}>
            <p><button type="button" className="catalog-lyric-seek" onClick={() => seekTo(line.startMs / 1000)}>{showTranslation ? line.translation || line.text : line.text}</button></p>
            {!showTranslation && line.transliteration && <p className="lyric-sub" dir="auto">{line.transliteration}</p>}
            {!showTranslation && line.translation && <p className="lyric-translation" dir="auto">{line.translation}</p>}
          </div>
        ))}
      </div>
    );
    const plain = catalog.unsyncedText?.trim();
    const translation = catalog.unsyncedTranslation?.trim();
    if (plain || translation) return (
      <div className="lyrics-panel expanded-lyrics catalog-live-lyrics plain-lyrics">
        {plain && <><span className="overline">{catalog.language ? `LYRICS · ${catalog.language}` : "LYRICS"}</span>{plain.split(/\r?\n/).filter(Boolean).map((line, index) => <div className="catalog-lyric-line" key={`lyric-${index}`} dir="auto"><p className="catalog-lyric-seek">{line}</p></div>)}</>}
        {translation && <div className="catalog-translation-block"><span className="overline">TRANSLATION{catalog.translationLanguage ? ` · ${catalog.translationLanguage}` : ""}</span>{translation.split(/\r?\n/).filter(Boolean).map((line, index) => <p key={`translation-${index}`} dir="auto">{line}</p>)}</div>}
      </div>
    );
  }
  if (isCatalogTrack && catalog !== undefined) return (
    <div className="lyrics-panel">
      <span className="overline">NO PUBLISHED LYRICS</span>
      <p>No published lyrics are available for this recording yet.</p>
    </div>
  );
  const lines = localLines;
  const current = currentLine;
  if (!lines || !lines.length)
    return (
      <div className="lyrics-panel lyrics-empty">
        <span className="lyrics-empty-icon" aria-hidden="true"><AudioLines size={22} /></span>
        <b>No lyrics found</b>
        <p>This recording doesn’t have embedded or sidecar lyrics.</p>
      </div>
    );
  return (
    <div style={lyricColorStyle} className={`lyrics-panel expanded-lyrics catalog-live-lyrics${lines.some((line) => line.time !== null) ? "" : " plain-lyrics"}`} onWheel={() => { scrolledAt.current = Date.now(); }} onTouchMove={() => { scrolledAt.current = Date.now(); }} onPointerDown={() => { scrolledAt.current = Date.now(); }}>
      <span className="overline">{lines.some((line) => line.time !== null) ? "TIMED LYRICS" : "PLAIN TEXT"}</span>
      {lines.map((line, i) => (
        <div key={`${i}-${line.text}`} ref={i === current ? activeLineRef : undefined} className={`catalog-lyric-line ${i === current ? "lyric-current" : i < current ? "lyric-past" : i === current + 1 && current >= 0 ? "lyric-next" : ""}`} dir="auto" aria-current={i === current ? "time" : undefined}>
          <p>{line.time === null ? <span className="catalog-lyric-seek">{line.text}</span> : <button type="button" className="catalog-lyric-seek" onClick={() => seekTo(line.time!)}>{line.text}</button>}</p>
        </div>
      ))}
    </div>
  );
}
