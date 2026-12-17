"use client";
import { Toggle } from "@/app/ui/toggle";


import Link from "next/link";
import { morphSurface } from "@/app/ui/morph-surface";
import { Slider } from "@/app/ui/slider";
import { useI18n } from "@/app/ui/i18n";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  Airplay, Cast, Check, Disc3, Flag, Heart, Link2, ListMusic, LoaderCircle, MoonStar, MoreHorizontal, Pause, Play, Repeat, Repeat1, Shuffle,
  SkipBack, SkipForward, UserRound, Volume1, Volume2, VolumeX,
} from "lucide-react";
import { formatTime, usePlayerUi } from "@/app/player/player-context";
import { usePlaybackFrame } from "@/app/player/use-playback-frame";
import { showToast } from "@/app/ui/toast-viewport";
import { AddToPlaylistDialog } from "@/app/(site)/explore/add-to-playlist-dialog";
import type { PlayerTrack } from "@/lib/player/types";
import type { SleepTimerMode } from "@/lib/player/sleep-timer";

export function PlayToggle({ size = "md", className = "" }: { size?: "sm" | "md" | "lg"; className?: string }) {
  const { playing, loading, toggle } = usePlayerUi();
  const iconSize = size === "lg" ? 28 : size === "md" ? 21 : 18;
  return (
    <button className={`np-play np-play-${size} ${className}`} type="button" aria-label={playing ? "Pause" : "Play"} data-playing={playing ? "true" : undefined} disabled={loading} onClick={toggle}>
      {loading ? <LoaderCircle className="is-spinning" size={iconSize} aria-hidden="true" />
        : playing ? <Pause size={iconSize} fill="currentColor" aria-hidden="true" />
          : <Play className="np-play-icon" size={iconSize} fill="currentColor" aria-hidden="true" />}
    </button>
  );
}

export function TransportControls({ size = "md" }: { size?: "md" | "lg" }) {
  const { shuffle, repeat, previous, next, toggleShuffle, cycleRepeat } = usePlayerUi();
  const icon = size === "lg" ? 24 : 19;
  return (
    <div className={`np-transport np-transport-${size}`}>
      <Toggle className="np-icon-button" type="button" aria-label={`Shuffle ${shuffle ? "on" : "off"}`} pressed={shuffle} data-active={shuffle ? "true" : undefined} onClick={toggleShuffle}><Shuffle size={size === "lg" ? 20 : 17} aria-hidden="true" /></Toggle>
      <button className="np-icon-button np-skip" type="button" aria-label="Previous track" onClick={previous}><SkipBack size={icon} fill="currentColor" aria-hidden="true" /></button>
      <PlayToggle size={size === "lg" ? "lg" : "md"} />
      <button className="np-icon-button np-skip" type="button" aria-label="Next track" onClick={next}><SkipForward size={icon} fill="currentColor" aria-hidden="true" /></button>
      <Toggle className="np-icon-button" type="button" aria-label={`Repeat ${repeat}`} pressed={repeat !== "off"} data-active={repeat !== "off" ? "true" : undefined} onClick={cycleRepeat}>
        {repeat === "one" ? <Repeat1 size={size === "lg" ? 20 : 17} aria-hidden="true" /> : <Repeat size={size === "lg" ? 20 : 17} aria-hidden="true" />}
      </Toggle>
    </div>
  );
}

/** Seek bar with a filled track, buffered hint and tabular time labels. Radix slider with keyboard and touch support. */
export function ProgressBar({ variant = "full" }: { variant?: "full" | "compact" | "line" }) {
  const { position, duration, seek, audioRef, audioKey, playing, buffering } = usePlayerUi();
  const [sample, setSample] = useState<{ key: string; seconds: number } | null>(null);
  usePlaybackFrame(audioRef, audioKey, playing, buffering, (seconds) => setSample({ key: audioKey, seconds }));
  const smoothPosition = sample?.key === audioKey ? sample.seconds : position;
  const max = Math.max(1, duration);
  const value = Math.min(Math.max(0, smoothPosition), max);
  const percent = (value / max) * 100;
  const style = { "--np-progress": `${percent}%` } as CSSProperties;
  if (variant === "line") {
    return <div className="np-progress-line" style={style} aria-hidden="true"><span /></div>;
  }
  return (
    <div className={`np-progress np-progress-${variant}`} style={style}>
      <span className="np-time" aria-hidden={variant === "compact" ? undefined : "true"}>{formatTime(value)}</span>
      <Slider label="Seek" valueText={`${formatTime(value)} of ${formatTime(max)}`} min={0} max={max} step={1} value={value} onValueChange={seek} />
      <span className="np-time" aria-hidden={variant === "compact" ? undefined : "true"}>{variant === "full" ? `-${formatTime(Math.max(0, max - value))}` : formatTime(max)}</span>
    </div>
  );
}

export function VolumeSlider({ className = "" }: { className?: string }) {
  const { volume, setVolume, toggleMute } = usePlayerUi();
  const Icon = volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
  return (
    <div className={`np-volume ${className}`} style={{ "--np-progress": `${Math.round(volume * 100)}%` } as CSSProperties}>
      <button className="np-icon-button" type="button" aria-label={volume === 0 ? "Unmute" : "Mute"} onClick={toggleMute}><Icon size={17} aria-hidden="true" /></button>
      <Slider label="Volume" min={0} max={1} step={0.01} value={volume} onValueChange={setVolume} />
    </div>
  );
}

const sleepOptions: Array<{ value: SleepTimerMode; label: string }> = [
  { value: "off", label: "Off" },
  { value: "15", label: "15 minutes" },
  { value: "30", label: "30 minutes" },
  { value: "45", label: "45 minutes" },
  { value: "60", label: "1 hour" },
  { value: "end", label: "End of this recording" },
];

function useCountdown(endsAt: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endsAt === null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [endsAt]);
  return endsAt === null ? null : Math.max(0, Math.round((endsAt - now) / 1_000));
}

/** Sends the audio to a Chromecast, AirPlay or other remote speaker; hidden when none is reachable. */
export function CastButton({ showLabel = false }: { showLabel?: boolean }) {
  const { cast } = usePlayerUi();
  const { t } = useI18n();
  if (!cast.available) return null;
  const connected = cast.state === "connected";
  const Icon = cast.kind === "airplay" ? Airplay : Cast;
  const label = cast.kind === "airplay" ? "AirPlay" : connected ? t.player.casting : cast.state === "connecting" ? t.player.connecting : t.player.cast;
  async function open() {
    try {
      await cast.prompt();
    } catch (error) {
      if (error instanceof Error && error.name === "NotAllowedError") return;
      showToast("Casting isn't available right now", "error", { description: error instanceof Error && error.message ? error.message : "Make sure your speaker is on the same network, then try again." });
    }
  }
  return (
    <button className={`np-icon-button${showLabel ? " np-labelled-button" : ""}`} type="button" aria-label={connected ? "Casting — choose a different speaker" : `${label} to a speaker or TV`} data-active={connected ? "true" : undefined} onClick={() => void open()}>
      <Icon size={17} aria-hidden="true" />{showLabel ? <span>{label}</span> : null}
    </button>
  );
}

export function SleepTimerMenu({ showLabel = false }: { showLabel?: boolean }) {
  const { sleepTimerMode, sleepTimerEndsAt, setSleepTimer } = usePlayerUi();
  const remaining = useCountdown(sleepTimerEndsAt);
  const active = sleepTimerMode !== "off";
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const label = sleepTimerMode === "end" ? "Ends after this recording" : remaining !== null ? `Stops in ${formatTime(remaining)}` : "Sleep timer";
  return (
    <DropdownMenu.Root modal={false} open={open} onOpenChange={(next) => { if (!next) morphSurface("sleep-timer", trigger.current, surface.current, true); setOpen(next); }}>
      <DropdownMenu.Trigger asChild>
        <button ref={trigger} className={`np-icon-button${showLabel ? " np-labelled-button" : ""}`} type="button" aria-label={`Sleep timer${active ? `: ${label}` : ""}`} data-active={active ? "true" : undefined}>
          <MoonStar size={17} aria-hidden="true" />{showLabel ? <span>{active ? label : "Sleep timer"}</span> : null}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content ref={surface} {...{ onPlaced: () => morphSurface("sleep-timer", trigger.current, surface.current) }} className="ui-menu np-menu np-sleep-menu" side="top" align="center" sideOffset={10} collisionPadding={12}>
          <DropdownMenu.Label className="ui-menu-label">Sleep timer{active ? ` · ${label}` : ""}</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={sleepTimerMode} onValueChange={(value) => {
            setSleepTimer(value as SleepTimerMode);
            const option = sleepOptions.find((item) => item.value === value);
            showToast(value === "off" ? "Sleep timer off" : `Sleep timer set · ${option?.label.toLowerCase()}`, "info");
          }}>
            {sleepOptions.map((option) => (
              <DropdownMenu.RadioItem key={option.value} className="ui-menu-item" value={option.value}>
                <span className="np-menu-check">{sleepTimerMode === option.value ? <Check size={14} aria-hidden="true" /> : null}</span>{option.label}
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Heart button for saving the current recording to the listener's library. */
export function LikeButton({ track, size = 20 }: { track: PlayerTrack; size?: number }) {
  const { canUseLibrary } = usePlayerUi();
  const [state, setState] = useState<{ trackId: string; liked: boolean } | null>(null);
  const [pending, setPending] = useState(false);
  const liked = state?.trackId === track.id ? state.liked : false;

  useEffect(() => {
    if (!canUseLibrary) return;
    const controller = new AbortController();
    void fetch(`/api/library/favorites?trackId=${encodeURIComponent(track.id)}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const result: { favorited?: boolean } = await response.json();
        setState({ trackId: track.id, liked: Boolean(result.favorited) });
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [canUseLibrary, track.id]);

  if (!canUseLibrary) return null;

  async function toggle() {
    const next = !liked;
    setPending(true);
    setState({ trackId: track.id, liked: next });
    try {
      const response = await fetch("/api/library/favorites", { method: next ? "POST" : "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trackId: track.id }) });
      if (!response.ok) throw new Error();
      showToast(next ? "Saved to your library" : "Removed from your library", "success", { description: track.title });
    } catch {
      setState({ trackId: track.id, liked: !next });
      showToast("Your library could not be updated.", "error");
    } finally {
      setPending(false);
    }
  }

  return (
    <Toggle className="np-icon-button np-like" type="button" aria-label={liked ? `Remove ${track.title} from your library` : `Save ${track.title} to your library`} pressed={liked} data-active={liked ? "true" : undefined} disabled={pending} onClick={() => void toggle()}>
      <Heart size={size} fill={liked ? "currentColor" : "none"} aria-hidden="true" />
    </Toggle>
  );
}

export function Equalizer({ playing }: { playing: boolean }) {
  return <span className="np-eq" data-playing={playing ? "true" : undefined} aria-hidden="true"><i /><i /><i /><i /></span>;
}

/** Track actions for the now-playing views. */
export function PlayerMoreMenu({ track, onNavigate, onShowQueue }: { track: PlayerTrack; onNavigate?: () => void; onShowQueue?: () => void }) {
  const { canUseLibrary } = usePlayerUi();
  const [playlistOpen, setPlaylistOpen] = useState(false);

  async function copyLink() {
    const url = `${window.location.origin}/tracks/${track.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Link copied", "success", { description: url });
    } catch {
      showToast("Copying is unavailable in this browser.", "error", { description: url });
    }
  }

  return (
    <>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild>
          <button className="np-icon-button" type="button" aria-label={`More options for ${track.title}`}><MoreHorizontal size={20} aria-hidden="true" /></button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content className="ui-menu np-menu" align="end" sideOffset={8} collisionPadding={12}>
            <DropdownMenu.Label className="ui-menu-label track-menu-heading"><strong>{track.title}</strong><span>{track.primaryArtist.name}</span></DropdownMenu.Label>
            {canUseLibrary ? <DropdownMenu.Item className="ui-menu-item" onSelect={() => window.setTimeout(() => setPlaylistOpen(true), 0)}><ListMusic size={16} aria-hidden="true" /> Add to playlist…</DropdownMenu.Item> : null}
            {onShowQueue ? <DropdownMenu.Item className="ui-menu-item" onSelect={onShowQueue}><ListMusic size={16} aria-hidden="true" /> Show up next</DropdownMenu.Item> : null}
            <DropdownMenu.Separator className="ui-menu-separator" />
            <DropdownMenu.Item className="ui-menu-item" asChild><Link href={`/tracks/${track.slug}`} onClick={onNavigate}><Disc3 size={16} aria-hidden="true" /> Go to recording</Link></DropdownMenu.Item>
            {track.primaryArtist.slug ? <DropdownMenu.Item className="ui-menu-item" asChild><Link href={`/artists/${track.primaryArtist.slug}`} onClick={onNavigate}><UserRound size={16} aria-hidden="true" /> Go to artist</Link></DropdownMenu.Item> : null}
            <DropdownMenu.Item className="ui-menu-item" onSelect={() => void copyLink()}><Link2 size={16} aria-hidden="true" /> Copy link</DropdownMenu.Item>
            <DropdownMenu.Separator className="ui-menu-separator" />
            <DropdownMenu.Item className="ui-menu-item" asChild><Link href={`/copyright/report?track=${encodeURIComponent(track.id)}`} onClick={onNavigate}><Flag size={16} aria-hidden="true" /> Report a rights concern</Link></DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {canUseLibrary ? <AddToPlaylistDialog track={track} open={playlistOpen} onOpenChange={setPlaylistOpen} onSignInRequired={() => showToast("Sign in to add recordings to a playlist.", "info")} /> : null}
    </>
  );
}
