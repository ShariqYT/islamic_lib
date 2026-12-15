import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  AlertTriangle,
  SlidersHorizontal,
  Cast,
  ChevronUp,
  Heart,
  ListMusic,
  MoreHorizontal,
  Moon,
  Pause,
  PictureInPicture2,
  Play,
  Repeat2,
  Shuffle,
  SkipBack,
  SkipForward,
  Feather,
  Volume2,
  VolumeX,
} from "lucide-react";
import { formatTime } from "../lib/format";
import { useHearingProtection } from "../lib/hearingProtection";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";
import { useLiveProgress } from "../lib/liveProgress";
import { useSeekDrag } from "../lib/useSeekDrag";
import { Artwork } from "./Artwork";
import { SleepTimer } from "./SleepTimer";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { HintTooltip } from "./ui/tooltip";
import { EqDialog } from "./EqDialog";
import { ConnectDialog } from "./ConnectDialog";

function seek(seconds: number) {
  if (isNativeDesktop)
    window.dispatchEvent(new CustomEvent("nasheed-seek", { detail: seconds }));
  else usePlayer.setState({ elapsed: seconds, elapsedFloat: seconds });
}
function RangeStyle(value: number, max: number): CSSProperties {
  return { "--range-fill": `${max > 0 ? (value / max) * 100 : 0}%` } as CSSProperties;
}

/**
 * Bottom mini player — always-visible transport bar.
 * Artwork, meta and the expand button open the full immersive player;
 * Quick tools are grouped separately from the playback transport; more
 * detailed controls are available in the expanded player and Zen mode.
 */
export function BottomPlayer() {
  const currentId = usePlayer((s) => s.currentId),
    playing = usePlayer((s) => s.playing),
    elapsed = usePlayer((s) => s.elapsed),
    volume = usePlayer((s) => s.volume),
    favorites = usePlayer((s) => s.favorites),
    toggleFavorite = usePlayer((s) => s.toggleFavorite),
    shuffle = usePlayer((s) => s.shuffle),
    toggleShuffle = usePlayer((s) => s.toggleShuffle),
    repeatMode = usePlayer((s) => s.repeatMode),
    cycleRepeat = usePlayer((s) => s.cycleRepeat),
    equalizerEnabled = usePlayer((s) => s.equalizerEnabled),
    setExpanded = usePlayer((s) => s.setExpanded),
    setQueueOpen = usePlayer((s) => s.setQueueOpen),
    toggleZenMode = usePlayer((s) => s.toggleZenMode),
    miniPlayer = usePlayer((s) => s.miniPlayer),
    toggleMiniPlayer = usePlayer((s) => s.toggleMiniPlayer);
  const toggle = usePlayer((s) => s.toggle),
    next = usePlayer((s) => s.next),
    previous = usePlayer((s) => s.previous),
    setVolume = usePlayer((s) => s.setVolume);
  const { isEarRisk, showWarningBanner, dismissWarning, lowerToSafeVolume } =
    useHearingProtection();
  const fillRef = useRef<HTMLSpanElement | null>(null);
  const bufferedRef = useRef<HTMLSpanElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);

  const allTracks = usePlayer((s) => s.tracks);
  const track = allTracks.find((item) => item.id === currentId) ?? null;
  const favorite = track ? favorites.includes(track.id) : false;
  const duration = track?.duration ?? 0;
  const { scrubTo } = useLiveProgress(duration, (_seconds, pct) => {
    const fill = fillRef.current;
    if (fill) fill.style.width = `${pct}%`;
    const buffered = bufferedRef.current;
    if (buffered) {
      const bufferedSecs = usePlayer.getState().buffered;
      buffered.style.width = `${duration > 0 ? Math.min(100, (bufferedSecs / duration) * 100) : 0}%`;
    }
    const thumb = thumbRef.current;
    if (thumb) thumb.style.left = `${pct}%`;
  });
  const applySeek = (seconds: number) => {
    scrubTo(seconds);
    seek(seconds);
  };
  const seekDrag = useSeekDrag(duration, applySeek);

  const [eqOpen, setEqOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [sleepRequest, setSleepRequest] = useState(0);
  const toolsButtonRef = useRef<HTMLButtonElement>(null);
  const skipMenuFocus = useRef(false);
  const sleepActive = usePlayer((s) => s.sleepTimer.kind !== "off");
  useEffect(() => {
    const toggle = () => setEqOpen((v) => !v);
    const toggleConnect = () => setConnectOpen((v) => !v);
    window.addEventListener("nasheed-toggle-eq", toggle);
    window.addEventListener("nasheed-toggle-connect", toggleConnect);
    return () => {
      window.removeEventListener("nasheed-toggle-eq", toggle);
      window.removeEventListener("nasheed-toggle-connect", toggleConnect);
    };
  }, []);

  const openExpanded = () => setExpanded(true);
  const openQueue = () => {
    setQueueOpen(true);
    setExpanded(true);
  };

  return (
    <>
    <EqDialog open={eqOpen} onClose={() => setEqOpen(false)} />
    <ConnectDialog open={connectOpen} onClose={() => setConnectOpen(false)} />
    <footer className="bottom-player" aria-label="Now playing bar">
      {track?.artworkUrl && <div className="bp-artwork-backdrop" aria-hidden="true"><img src={track.artworkUrl} alt="" draggable={false} /></div>}
      {/* razor-thin seek line flush with the bar's top edge (custom overlay;
          the wide invisible hit area above it is a pointer-capturing slider) */}
      <div
        ref={seekDrag.hitRef}
        className="bp-seek"
        role="slider"
        tabIndex={track ? 0 : -1}
        aria-label="Playback position"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={Math.floor(duration) || 1}
        aria-valuenow={Math.min(Math.max(Math.floor(elapsed), 0), Math.floor(duration) || 1)}
        onPointerDown={seekDrag.onPointerDown}
        onPointerMove={seekDrag.onPointerMove}
        onPointerUp={seekDrag.onPointerUp}
        onPointerCancel={seekDrag.onPointerCancel}
        onKeyDown={seekDrag.onKeyDown}
      />
      <div className="bp-progress" aria-hidden="true">
        <span className="bp-progress-buffered" ref={bufferedRef} />
        <span className="bp-progress-fill" ref={fillRef} />
        <span className="bp-progress-thumb" ref={thumbRef} />
      </div>

      <div className="bp-side bp-left">
        {track ? (
          <HintTooltip label="Open full player" side="top">
            <button className="bp-track" onClick={openExpanded} aria-label="Open full player">
            <Artwork track={track} size="small" className="bp-art" />
            <span className="bp-meta">
              <b>{track.title}</b>
              <small>{track.reciter}</small>
            </span>
            </button>
          </HintTooltip>
        ) : (
          <div className="bp-track bp-track-empty">
            <span className="bp-meta">
              <b>Nothing playing</b>
              <small>Pick a recording to start</small>
            </span>
          </div>
        )}
        <HintTooltip label="Favorite" side="top">
          <button
            className={`tool-btn bp-fav ${favorite ? "is-favorite" : ""}`}
            onClick={() => track && toggleFavorite(track.id)}
            aria-label="Toggle favorite"
            aria-pressed={favorite}
            disabled={!track}
          >
            <Heart size={16} fill={favorite ? "currentColor" : "none"} />
          </button>
        </HintTooltip>
      </div>

      <div className="bp-center">
        <span className="bp-time" aria-hidden>{formatTime(elapsed)}</span>
        <div className="bp-transport" data-tour="transport">
          <HintTooltip label="Shuffle" side="top">
            <button
              className={`transport-btn mode-button ${shuffle ? "mode-active" : ""}`}
              onClick={toggleShuffle}
              aria-label="Shuffle"
              aria-pressed={shuffle}
            >
              <Shuffle size={16} />
            </button>
          </HintTooltip>
          <HintTooltip label="Previous" side="top">
            <button className="transport-btn" onClick={previous} aria-label="Previous">
              <SkipBack size={19} fill="currentColor" />
            </button>
          </HintTooltip>
          <HintTooltip label={playing ? "Pause (Space)" : "Play (Space)"} side="top">
            <button
              className="bp-play"
              onClick={toggle}
              aria-label={playing ? "Pause" : "Play"}
              aria-pressed={playing}
            >
              {playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" className="bp-play-icon" />}
            </button>
          </HintTooltip>
          <HintTooltip label="Next" side="top">
            <button className="transport-btn" onClick={next} aria-label="Next">
              <SkipForward size={19} fill="currentColor" />
            </button>
          </HintTooltip>
          <HintTooltip label={`Repeat: ${repeatMode}`} side="top">
            <button
              className={`transport-btn mode-button ${repeatMode !== "off" ? "mode-active" : ""}`}
              onClick={cycleRepeat}
              aria-label={`Repeat ${repeatMode}`}
              aria-pressed={repeatMode !== "off"}
            >
              <Repeat2 size={16} />
              {repeatMode === "one" && <small className="bp-repeat-one">1</small>}
            </button>
          </HintTooltip>
        </div>
        <span className="bp-time" aria-hidden>{formatTime(duration)}</span>
      </div>

      <div className="bp-side bp-right">
        <div className="bp-more-anchor">
          <DropdownMenu.Root>
            <HintTooltip label="Player tools" side="top">
              <DropdownMenu.Trigger asChild>
                <button ref={toolsButtonRef} className="tool-btn bp-more" aria-label="Player tools" data-tour="player-tools">
                  <MoreHorizontal size={19} />
                  {(equalizerEnabled || sleepActive || miniPlayer) && <span className="bp-more-indicator" aria-hidden="true" />}
                </button>
              </DropdownMenu.Trigger>
            </HintTooltip>
            <DropdownMenu.Portal>
              <DropdownMenu.Content className="bp-tools-menu" side="top" align="end" sideOffset={10} collisionPadding={12}
                onCloseAutoFocus={(event) => { if (skipMenuFocus.current) event.preventDefault(); skipMenuFocus.current = false; }}>
                <DropdownMenu.Label className="bp-tools-label">Playback tools</DropdownMenu.Label>
                <DropdownMenu.Item className="bp-tools-item" onSelect={() => { skipMenuFocus.current = true; openQueue(); }}><ListMusic size={16} /><span>Queue</span><kbd>Q</kbd></DropdownMenu.Item>
                <DropdownMenu.Item className="bp-tools-item" onSelect={() => { skipMenuFocus.current = true; setEqOpen(true); }}><SlidersHorizontal size={16} /><span>Equalizer</span>{equalizerEnabled && <small>On</small>}<kbd>E</kbd></DropdownMenu.Item>
                <DropdownMenu.Item className="bp-tools-item" onSelect={() => { skipMenuFocus.current = true; setConnectOpen(true); }}><Cast size={16} /><span>Connect &amp; audio output</span></DropdownMenu.Item>
                <DropdownMenu.Separator className="bp-tools-separator" />
                <DropdownMenu.Label className="bp-tools-label">Listening modes</DropdownMenu.Label>
                <DropdownMenu.Item className="bp-tools-item" onSelect={() => { skipMenuFocus.current = true; setSleepRequest((n) => n + 1); }}><Moon size={16} /><span>Sleep timer</span>{sleepActive && <small>On</small>}</DropdownMenu.Item>
                <DropdownMenu.Item className="bp-tools-item" onSelect={() => { skipMenuFocus.current = true; toggleZenMode(); }}><Feather size={16} /><span>Zen mode</span><kbd>Z</kbd></DropdownMenu.Item>
                <DropdownMenu.Item className="bp-tools-item" onSelect={toggleMiniPlayer}><PictureInPicture2 size={16} /><span>Compact mini player</span>{miniPlayer && <small>On</small>}<kbd>P</kbd></DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
          <SleepTimer hideTrigger openRequest={sleepRequest} onExternalClose={() => toolsButtonRef.current?.focus()}
            onExpire={() => {
              if (isNativeDesktop) window.dispatchEvent(new CustomEvent("nasheed-stop"));
              usePlayer.setState({ playing: false });
            }}
          />
        </div>
        <span className="bp-divider" aria-hidden="true" />
        <div className="bp-volume-wrap" style={{ position: "relative" }}>
          {showWarningBanner && (
            <div className="ear-warning-popover" role="alert">
              <div className="ear-warning-head">
                <AlertTriangle size={15} />
                <b>Hearing Protection Alert ({Math.round(volume)}%)</b>
              </div>
              <p>
                Windows volume is ≥80% and player volume is above 50%. Listening at high volume for long periods can cause ear damage.
              </p>
              <div className="ear-warning-actions">
                <button type="button" className="btn btn-primary btn-xs" onClick={lowerToSafeVolume}>
                  Safe 50%
                </button>
                <button type="button" className="btn btn-ghost btn-xs" onClick={dismissWarning}>
                  Dismiss
                </button>
              </div>
            </div>
          )}
          <HintTooltip
            label={
              isEarRisk
                ? `Volume ${Math.round(volume)}% — High volume (hearing risk)`
                : `Volume ${Math.round(volume)}%`
            }
            side="top"
          >
            <div
              className={`bp-volume ${isEarRisk ? "bp-volume-warn" : ""}`}
              onWheel={(e) => {
                e.preventDefault();
                const delta = e.deltaY < 0 ? 1 : -1;
                setVolume(Math.round(volume) + delta);
              }}
            >
              {volume === 0 ? (
                <VolumeX size={15} />
              ) : isEarRisk ? (
                <AlertTriangle size={14} className="ear-warn-icon" />
              ) : (
                <Volume2 size={15} />
              )}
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
          </HintTooltip>
        </div>
        <span className="bp-divider" aria-hidden="true" />
        <HintTooltip label="Full-screen player" side="top">
          <button className="tool-btn bp-expand" onClick={openExpanded} aria-label="Full-screen player">
            <ChevronUp size={18} />
          </button>
        </HintTooltip>
      </div>
    </footer>
    </>
  );
}
