"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { gsap } from "gsap";
import { ArrowDown, ArrowUp, Captions, ListMusic, LoaderCircle, Maximize2, MoonStar, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume2, VolumeX, X } from "lucide-react";
import { usePlayerStore } from "@/lib/player/store";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { isSleepTimerExpired } from "@/lib/player/sleep-timer";
import { getOfflineTrack } from "@/lib/player/offline-library";
import { OfflineSaveControl } from "@/app/player/offline-save-control";
import { PlayerLyricsPanel } from "@/app/player/player-lyrics-panel";
import { SelectField } from "@/app/ui/select";
import { hasPermission } from "@/lib/auth/permissions";
import { requestListenAccess } from "@/app/player/listen-gate";

export function PlayerShell() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const expandedPanelRef = useRef<HTMLElement>(null);
  const lastPersistedSecond = useRef(-1);
  const historySessionRef = useRef<{ trackId: string; sessionId: string } | null>(null);
  const offlineObjectUrlRef = useRef<string | null>(null);
  const queue = usePlayerStore((state) => state.queue);
  const currentIndex = usePlayerStore((state) => state.currentIndex);
  const current = queue[currentIndex] ?? null;
  const currentId = current?.id;
  const currentSlug = current?.slug;
  const playing = usePlayerStore((state) => state.playing);
  const position = usePlayerStore((state) => state.positionSeconds);
  const volume = usePlayerStore((state) => state.volume);
  const shuffle = usePlayerStore((state) => state.shuffle);
  const repeat = usePlayerStore((state) => state.repeat);
  const sleepTimerMode = usePlayerStore((state) => state.sleepTimerMode);
  const sleepTimerEndsAt = usePlayerStore((state) => state.sleepTimerEndsAt);
  const setPlaying = usePlayerStore((state) => state.setPlaying);
  const setPosition = usePlayerStore((state) => state.setPosition);
  const setVolume = usePlayerStore((state) => state.setVolume);
  const toggleShuffle = usePlayerStore((state) => state.toggleShuffle);
  const cycleRepeat = usePlayerStore((state) => state.cycleRepeat);
  const setSleepTimerMode = usePlayerStore((state) => state.setSleepTimerMode);
  const nextTrack = usePlayerStore((state) => state.nextTrack);
  const previousTrack = usePlayerStore((state) => state.previousTrack);
  const playTrack = usePlayerStore((state) => state.playTrack);
  const removeFromQueue = usePlayerStore((state) => state.removeFromQueue);
  const moveQueueItem = usePlayerStore((state) => state.moveQueueItem);
  const clearQueue = usePlayerStore((state) => state.clearQueue);
  const seekRequest = usePlayerStore((state) => state.seekRequest);
  const consumeSeekRequest = usePlayerStore((state) => state.consumeSeekRequest);
  const updatedAt = usePlayerStore((state) => state.updatedAt);
  const serverUpdatedAt = usePlayerStore((state) => state.serverUpdatedAt);
  const syncedUserId = usePlayerStore((state) => state.syncedUserId);
  const hydrateSyncedState = usePlayerStore((state) => state.hydrateSyncedState);
  const pathname = usePathname();
  const { data: authSession, status: sessionStatus } = useSession();
  // Only accounts with a personal library sync playback and record listening history;
  // skipping the requests for everyone else avoids guaranteed 401/403 responses.
  const sessionRole = authSession?.user?.role;
  const canSyncLibrary = sessionStatus === "authenticated" && Boolean(sessionRole && hasPermission(sessionRole, "library:manage-own"));
  const signedOut = sessionStatus === "unauthenticated";
  const resetPlayer = usePlayerStore((state) => state.resetPlayer);

  // Listening requires an account: when the session ends, stop audio and forget this device's queue.
  useEffect(() => {
    if (!signedOut) return;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
    }
    if (usePlayerStore.getState().queue.length || usePlayerStore.getState().syncedUserId) resetPlayer();
  }, [signedOut, resetPlayer]);

  const [mediaSource, setMediaSource] = useState<{ trackId: string; url: string } | null>(null);
  const [historySessionId, setHistorySessionId] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [loading, setLoading] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const lastVolume = useRef(0.8);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [expandedVisible, setExpandedVisible] = useState(false);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [lyricsClock, setLyricsClock] = useState<{ trackId: string | undefined; position: number }>({ trackId: undefined, position: 0 });
  const [queueOpen, setQueueOpen] = useState(false);
  const playerSyncReady = useRef(false);
  const playerSyncTimer = useRef<number | null>(null);
  const sourceIsCurrent = Boolean(currentId && mediaSource?.trackId === currentId);
  const sourceUrl = sourceIsCurrent ? mediaSource?.url ?? "" : "";
  const lyricsPosition = lyricsClock.trackId === currentId ? lyricsClock.position : position;

  const refreshSyncedPlayer = useCallback(async () => {
    try {
      const response = await fetch("/api/library/player-state", { cache: "no-store" });
      if (!response.ok) return;
      const result = await response.json() as { userId?: string; state?: {
        queue: typeof queue; currentIndex: number; positionSeconds: number; volume: number; shuffle: boolean;
        repeat: "off" | "all" | "one"; updatedAt: number;
      } | null };
      if (!result.userId) return;
      const local = usePlayerStore.getState();
      const remoteUpdatedAt = result.state?.updatedAt ?? 0;
      const localHasUnsyncedChanges = local.updatedAt > local.serverUpdatedAt;
      if (local.syncedUserId !== result.userId || (remoteUpdatedAt > local.serverUpdatedAt && (!localHasUnsyncedChanges || remoteUpdatedAt > local.updatedAt))) {
        hydrateSyncedState({
          queue: result.state?.queue ?? [],
          currentIndex: result.state?.currentIndex ?? 0,
          positionSeconds: result.state?.positionSeconds ?? 0,
          volume: result.state?.volume ?? 0.8,
          shuffle: result.state?.shuffle ?? false,
          repeat: result.state?.repeat ?? "off",
          updatedAt: result.state?.updatedAt ?? Date.now(),
          syncedUserId: result.userId,
        });
      } else if (remoteUpdatedAt > local.serverUpdatedAt) {
        // Keep a newer local edit, but remember the server version it must replace.
        usePlayerStore.getState().markServerSynced(remoteUpdatedAt);
      }
      playerSyncReady.current = true;
    } catch { /* Keep local playback available during a network interruption. */ }
  }, [hydrateSyncedState]);

  useEffect(() => {
    if (!canSyncLibrary) {
      playerSyncReady.current = false;
      return;
    }
    void refreshSyncedPlayer();
  }, [pathname, refreshSyncedPlayer, canSyncLibrary]);

  useEffect(() => {
    if (!canSyncLibrary) return;
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void refreshSyncedPlayer();
    };
    const interval = window.setInterval(refreshWhenVisible, 30_000);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [refreshSyncedPlayer, canSyncLibrary]);

  useEffect(() => {
    if (!playerSyncReady.current || !syncedUserId || updatedAt <= serverUpdatedAt || playerSyncTimer.current !== null) return;
    playerSyncTimer.current = window.setTimeout(() => {
      playerSyncTimer.current = null;
      const state = usePlayerStore.getState();
      if (state.updatedAt <= state.serverUpdatedAt) return;
      void fetch("/api/library/player-state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackIds: state.queue.map((item) => item.id),
          currentIndex: state.currentIndex,
          positionSeconds: state.queue.length ? state.positionSeconds : 0,
          volume: state.volume,
          shuffle: state.shuffle,
          repeat: state.repeat,
        }),
      }).then(async (response) => {
        if (response.status === 409) void refreshSyncedPlayer();
        else if (response.status === 401) playerSyncReady.current = false;
        else if (response.ok) {
          const result = await response.json() as { updatedAt?: number };
          if (typeof result.updatedAt === "number") usePlayerStore.getState().markServerSynced(result.updatedAt);
        }
      }).catch(() => undefined);
    }, 10_000);
  }, [queue, currentIndex, position, volume, shuffle, repeat, updatedAt, serverUpdatedAt, syncedUserId, refreshSyncedPlayer]);

  useEffect(() => () => {
    if (playerSyncTimer.current !== null) window.clearTimeout(playerSyncTimer.current);
  }, []);

  const syncHistory = useCallback((completed = false) => {
    const session = historySessionRef.current;
    if (!session) return;
    const secondsPlayed = Math.floor(audioRef.current?.currentTime ?? 0);
    void fetch(`/api/library/history/${encodeURIComponent(session.sessionId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secondsPlayed, ...(completed ? { completed: true } : {}) }),
    }).catch(() => undefined);
  }, []);

  const recordHistory = useCallback((trackId: string) => {
    if (!canSyncLibrary) return;
    let session = historySessionRef.current;
    if (!session || session.trackId !== trackId) {
      session = { trackId, sessionId: crypto.randomUUID() };
      historySessionRef.current = session;
      setHistorySessionId(null);
    }
    if (historySessionId === session.sessionId) return;
    const sessionId = session.sessionId;
    void fetch("/api/library/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId, sessionId }),
    }).then((response) => {
      if (response.ok && historySessionRef.current?.sessionId === sessionId) setHistorySessionId(sessionId);
    }).catch(() => undefined);
  }, [historySessionId, canSyncLibrary]);

  useEffect(() => {
    const session = historySessionRef.current;
    if (!currentId || !historySessionId || session?.trackId !== currentId || session.sessionId !== historySessionId) return;
    if (!playing) {
      syncHistory();
      return;
    }
    const timer = window.setInterval(() => syncHistory(), 15_000);
    return () => window.clearInterval(timer);
  }, [currentId, historySessionId, playing, syncHistory]);

  useEffect(() => {
    if (sleepTimerEndsAt === null) return;
    const timer = window.setInterval(() => {
      if (!isSleepTimerExpired(sleepTimerEndsAt, Date.now())) return;
      setSleepTimerMode("off");
      setPlaying(false);
      setError("Sleep timer ended.");
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [setPlaying, setSleepTimerMode, sleepTimerEndsAt]);

  const refreshSource = useCallback(async (slug: string, trackId: string) => {
    const offlineRecord = await getOfflineTrack(trackId).catch(() => null);
    if (offlineRecord) {
      if (offlineObjectUrlRef.current) URL.revokeObjectURL(offlineObjectUrlRef.current);
      const localUrl = URL.createObjectURL(offlineRecord.audio);
      offlineObjectUrlRef.current = localUrl;
      setMediaSource({ trackId, url: localUrl });
      return localUrl;
    }
    const response = await fetch(`/api/catalog/tracks/${encodeURIComponent(slug)}/media`, { cache: "no-store" });
    const result: { audioUrl?: string; error?: string } = await response.json();
    if (response.status === 401) requestListenAccess();
    if (!response.ok || !result.audioUrl) throw new Error(result.error ?? "Audio is temporarily unavailable.");
    setMediaSource({ trackId, url: result.audioUrl });
    return result.audioUrl;
  }, []);

  useEffect(() => {
    if (!currentId || !currentSlug) return;
    let cancelled = false;
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    if (offlineObjectUrlRef.current) {
      URL.revokeObjectURL(offlineObjectUrlRef.current);
      offlineObjectUrlRef.current = null;
    }

    async function loadSource() {
      try {
        const offlineRecord = await getOfflineTrack(currentId).catch(() => null);
        if (cancelled) return;
        if (offlineRecord) {
          const localUrl = URL.createObjectURL(offlineRecord.audio);
          offlineObjectUrlRef.current = localUrl;
          setMediaSource({ trackId: currentId, url: localUrl });
          setError("");
          return;
        }
        const response = await fetch(`/api/catalog/tracks/${encodeURIComponent(currentSlug)}/media`, { cache: "no-store" });
        const result: { audioUrl?: string; error?: string } = await response.json();
        if (response.status === 401 && !cancelled && usePlayerStore.getState().playing) requestListenAccess();
        if (!response.ok || !result.audioUrl) throw new Error(result.error ?? "Audio is temporarily unavailable.");
        if (cancelled) return;
        setMediaSource({ trackId: currentId, url: result.audioUrl });
        setError("");
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "Audio is temporarily unavailable.");
          setPlaying(false);
        }
      }
    }
    void loadSource();
    return () => {
      cancelled = true;
      if (offlineObjectUrlRef.current) {
        URL.revokeObjectURL(offlineObjectUrlRef.current);
        offlineObjectUrlRef.current = null;
      }
    };
  }, [currentId, currentSlug, setPlaying]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !sourceUrl) return;
    if (audio.src !== sourceUrl) {
      audio.src = sourceUrl;
      audio.load();
    }
    audio.volume = volume;
    if (playing) {
      void audio.play().catch((playError: unknown) => {
        setPlaying(false);
        setError(playError instanceof Error && playError.name === "NotAllowedError"
          ? "Tap Play to start listening."
          : "This recording could not be played.");
      });
    } else {
      audio.pause();
    }
  }, [playing, sourceUrl, volume, setPlaying]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !seekRequest || seekRequest.trackId !== currentId) return;
    const seek = () => {
      audio.currentTime = seekRequest.seconds;
      setPosition(seekRequest.seconds);
      consumeSeekRequest(seekRequest.requestId);
    };
    if (audio.readyState >= 1) seek();
    else {
      audio.addEventListener("loadedmetadata", seek, { once: true });
      return () => audio.removeEventListener("loadedmetadata", seek);
    }
  }, [currentId, seekRequest, setPosition, consumeSeekRequest]);

  useEffect(() => {
    if (!current) return;
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.primaryArtist.name,
      album: "NasheedLibrary",
    });
    const handlers: Array<[MediaSessionAction, MediaSessionActionHandler | null]> = [
      ["play", () => setPlaying(true)],
      ["pause", () => setPlaying(false)],
      ["previoustrack", () => previousTrack()],
      ["nexttrack", () => nextTrack()],
      ["seekto", (event) => {
        if (event.seekTime !== undefined && audioRef.current) {
          audioRef.current.currentTime = event.seekTime;
          setPosition(event.seekTime);
        }
      }],
    ];
    for (const [action, handler] of handlers) {
      try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* Unsupported action. */ }
    }
    return () => {
      for (const [action] of handlers) {
        try { navigator.mediaSession.setActionHandler(action, null); } catch { /* Unsupported action. */ }
      }
    };
  }, [currentId, current, nextTrack, previousTrack, setPlaying, setPosition]);

  const toggleMute = useCallback(() => {
    const currentVolume = usePlayerStore.getState().volume;
    if (currentVolume > 0) {
      lastVolume.current = currentVolume;
      setVolume(0);
    } else {
      setVolume(lastVolume.current || 0.8);
    }
  }, [setVolume]);

  useEffect(() => {
    function handleKeyboard(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && (
        target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName)
      )) return;
      if (event.code === "Space") {
        event.preventDefault();
        setPlaying(!usePlayerStore.getState().playing);
      } else if (event.code === "KeyM" && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        toggleMute();
      } else if (event.altKey && event.key === "ArrowRight") {
        event.preventDefault();
        nextTrack();
      } else if (event.altKey && event.key === "ArrowLeft") {
        event.preventDefault();
        previousTrack();
      } else if (event.key === "ArrowRight" && audioRef.current) {
        const next = Math.min(audioRef.current.duration || duration, audioRef.current.currentTime + 10);
        audioRef.current.currentTime = next;
        setPosition(next);
      } else if (event.key === "ArrowLeft" && audioRef.current) {
        const next = Math.max(0, audioRef.current.currentTime - 10);
        audioRef.current.currentTime = next;
        setPosition(next);
      }
    }
    window.addEventListener("keydown", handleKeyboard);
    return () => window.removeEventListener("keydown", handleKeyboard);
  }, [duration, nextTrack, previousTrack, setPlaying, setPosition, toggleMute]);

  const formattedPosition = useMemo(() => formatTime(position), [position]);
  const maxDuration = Math.max(1, duration || current?.durationSeconds || 1);

  const openExpanded = useCallback(() => {
    setExpandedVisible(true);
    setExpanded(true);
  }, []);

  const closeExpanded = useCallback(() => {
    setExpanded(false);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setExpandedVisible(false);
      return;
    }
    window.setTimeout(() => setExpandedVisible(false), 300);
  }, []);

  useEffect(() => {
    const element = expandedPanelRef.current;
    if (!element || !expandedVisible) return;
    gsap.killTweensOf(element);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set(element, { clearProps: "opacity,visibility,transform" });
      return;
    }

    if (expanded) {
      gsap.fromTo(element,
        { autoAlpha: 0, y: 16, scale: 0.965 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.36, ease: "power3.out", overwrite: true },
      );
    } else {
      gsap.to(element, {
        autoAlpha: 0,
        y: 12,
        scale: 0.97,
        duration: 0.26,
        ease: "power2.in",
        overwrite: true,
        onComplete: () => setExpandedVisible(false),
      });
    }

    return () => { gsap.killTweensOf(element); };
  }, [expanded, expandedVisible]);

  useEffect(() => {
    if (!expanded && !lyricsOpen && !queueOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (lyricsOpen) setLyricsOpen(false);
      else if (queueOpen) setQueueOpen(false);
      else closeExpanded();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [closeExpanded, expanded, lyricsOpen, queueOpen]);

  useEffect(() => {
    if (!expanded || !expandedPanelRef.current) return;
    const panel = expandedPanelRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    const background = Array.from(document.querySelectorAll<HTMLElement>("body > .site-header, #main-content, body > .site-footer"));
    const inertBefore = background.map((node) => node.inert);
    background.forEach((node) => { node.inert = true; });
    document.body.style.overflow = "hidden";
    panel.querySelector<HTMLButtonElement>(".player-close")?.focus();
    function trapFocus(event: KeyboardEvent) {
      if (event.key !== "Tab") return;
      const controls = Array.from(panel.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex="0"]')).filter((node) => node.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    panel.addEventListener("keydown", trapFocus);
    return () => {
      panel.removeEventListener("keydown", trapFocus);
      document.body.style.overflow = previousOverflow;
      background.forEach((node, i) => { node.inert = inertBefore[i]; });
      previouslyFocused?.focus();
    };
  }, [expanded]);

  async function startPlayback() {
    if (!current || !currentId || !currentSlug) return;
    setLoading(true);
    setError("");
    try {
      const url = await refreshSource(currentSlug, currentId);
      const audio = audioRef.current;
      if (audio) {
        audio.src = url;
        audio.load();
        await waitForAudioMetadata(audio);
        audio.currentTime = Math.min(usePlayerStore.getState().positionSeconds, audio.duration || maxDuration);
        audio.volume = usePlayerStore.getState().volume;
        await audio.play();
        setPlaying(true);
      }
    } catch (playError) {
      setPlaying(false);
      setError(playError instanceof Error && playError.name === "NotAllowedError"
        ? "Tap Play again to start listening."
        : playError instanceof Error ? playError.message : "This recording could not be played.");
    } finally {
      setLoading(false);
    }
  }

  function togglePlayback() {
    if (playing) setPlaying(false);
    else void startPlayback();
  }

  function handleEnded() {
    syncHistory(true);
    if (sleepTimerMode === "end") {
      setSleepTimerMode("off");
      setPlaying(false);
      setError("Sleep timer ended.");
      return;
    }
    if (repeat === "one") {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        void audio.play().catch(() => setPlaying(false));
      }
      setPosition(0);
      return;
    }
    const previousIndex = usePlayerStore.getState().currentIndex;
    nextTrack();
    const nextState = usePlayerStore.getState();
    if (nextState.currentIndex === previousIndex && !nextState.playing) setError("Queue finished.");
  }

  if (!current || signedOut) return null;

  const lyricsPanel = lyricsOpen && currentSlug && <PlayerLyricsPanel key={currentSlug} slug={currentSlug} positionSeconds={lyricsPosition} onSeek={(seconds) => {
        setLyricsClock({ trackId: currentId, position: seconds });
        setPosition(seconds);
        if (audioRef.current) audioRef.current.currentTime = seconds;
      }} onClose={() => setLyricsOpen(false)} />;
  const queuePanel = queueOpen && <section className="player-queue" role="region" aria-label="Playback queue">
          <div className="player-panel-heading"><h2><ListMusic size={18} aria-hidden="true" /> Up next</h2><button type="button" onClick={clearQueue}>Clear queue</button><button type="button" aria-label="Close queue" onClick={() => setQueueOpen(false)}><X size={18} aria-hidden="true" /></button></div>
        <ol>
          {queue.map((track, index) => <li className={index === currentIndex ? "queue-current" : ""} key={`${track.id}-${index}`}>
            <span className="queue-rank">{index === currentIndex ? <span className="queue-playing-dot" /> : String(index + 1).padStart(2, "0")}</span><CatalogArtwork src={track.artworkUrl} title={track.title} className="queue-artwork" /><button className="queue-track" type="button" aria-current={index === currentIndex ? "true" : undefined} onClick={() => playTrack(track)}><span>{track.title}</span><small>{track.primaryArtist.name}</small></button>
            <div className="queue-item-actions">
              <button type="button" aria-label={`Move ${track.title} up`} disabled={index === 0} onClick={() => moveQueueItem(index, index - 1)}><ArrowUp size={14} aria-hidden="true" /></button>
              <button type="button" aria-label={`Move ${track.title} down`} disabled={index === queue.length - 1} onClick={() => moveQueueItem(index, index + 1)}><ArrowDown size={14} aria-hidden="true" /></button>
              <button type="button" aria-label={`Remove ${track.title} from queue`} onClick={() => removeFromQueue(index)}><X size={14} aria-hidden="true" /></button>
            </div>
          </li>)}
        </ol>
      </section>;
  const playbackLabel = loading ? "Connecting to your recording…" : buffering ? "Buffering audio…" : playing ? "Now playing" : "Ready when you are";

  return (
    <>
      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={() => { if (currentId) recordHistory(currentId); }}
        onLoadedMetadata={(event) => {
          const audio = event.currentTarget;
          if (Number.isFinite(audio.duration)) {
            setDuration(audio.duration);
            audio.currentTime = Math.min(usePlayerStore.getState().positionSeconds, audio.duration);
            setLyricsClock({ trackId: currentId, position: audio.currentTime });
          }
        }}
        onTimeUpdate={(event) => {
          const currentTime = event.currentTarget.currentTime;
          const second = Math.floor(currentTime);
          if (lyricsOpen && Math.abs(currentTime - lyricsPosition) >= 0.2) setLyricsClock({ trackId: currentId, position: currentTime });
          if (second !== lastPersistedSecond.current) {
            lastPersistedSecond.current = second;
            setPosition(currentTime);
          }
        }}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onCanPlay={() => setBuffering(false)}
        onEnded={handleEnded}
        onError={() => { if (playing) setError("Audio link expired or unavailable. Press Play to refresh it."); }}
      />

      {expandedVisible && <section ref={expandedPanelRef} className="player-expanded" role="dialog" aria-modal="true" aria-label="Expanded audio player" aria-hidden={!expanded} inert={!expanded}>
        <button className="player-close" type="button" aria-label="Collapse expanded player" onClick={closeExpanded}><X size={19} aria-hidden="true" /></button>
        <button className={`player-expanded-lyrics-toggle${lyricsOpen ? " is-active" : ""}`} type="button" aria-pressed={lyricsOpen} onClick={() => setLyricsOpen(!lyricsOpen)}><Captions size={17} aria-hidden="true" /> Lyrics</button>
        <header className="expanded-topline"><span className="eyebrow"><span className="eyebrow-dot" /> YOUR LISTENING SPACE</span><button type="button" className="expanded-queue-toggle" aria-expanded={queueOpen} onClick={() => setQueueOpen(!queueOpen)}><ListMusic size={17} /> Up next · {queue.length}</button></header>
        <div className="expanded-listening-layout"><div className="expanded-visual">
        <CatalogArtwork src={current.artworkUrl} title={current.title} className="expanded-art" />
        <span className="expanded-art-caption">LESS NOISE. MORE SOUL.</span></div><div className="expanded-details">
        <span className="expanded-playback-state" role="status">{(loading || buffering) && <LoaderCircle size={13} className="is-spinning" />}{playbackLabel}</span>
        <h2>{current.title}</h2>
        <p>{current.primaryArtist.name} · {current.language}</p>
        <PlayerControls
          playing={playing}
          loading={loading}
          shuffle={shuffle}
          repeat={repeat}
          position={position}
          duration={maxDuration}
          volume={volume}
          onToggle={togglePlayback}
          onPrevious={previousTrack}
          onNext={nextTrack}
          onShuffle={toggleShuffle}
          onRepeat={cycleRepeat}
          onSeek={(value) => { setPosition(value); if (audioRef.current) audioRef.current.currentTime = value; }}
          onVolume={setVolume}
          onToggleMute={toggleMute}
          formattedPosition={formattedPosition}
          sleepTimerMode={sleepTimerMode}
          onSleepTimer={setSleepTimerMode}
        />
        <div className="expanded-save-tools"><OfflineSaveControl track={current} />
        <Link className="offline-library-link" href={`/tracks/${current.slug}`} onClick={closeExpanded}>Open recording page <span aria-hidden="true">↗</span></Link>
        <Link className="offline-library-link" href="/offline" onClick={closeExpanded}>Manage offline recordings <span aria-hidden="true">↗</span></Link>
        </div>{error && <div className="player-error" role="status"><span>{error}</span><button type="button" disabled={loading} onClick={() => void startPlayback()}>Try again</button></div>}
        <p className="player-keyboard-hint">Space to pause · M to mute · Arrow keys to seek · Escape to close</p></div></div>
        {lyricsPanel}{queuePanel}
      </section>}

      {!expandedVisible && lyricsPanel}
      {!expandedVisible && queuePanel}

      <div className="mini-player" aria-label="Audio player" inert={expanded}>
        <div className="mini-track">
          <button className="mini-art" type="button" aria-label="Expand player" onClick={openExpanded}>
            <CatalogArtwork src={current.artworkUrl} title={current.title} className="mini-art-image" />
          </button>
          <div className="mini-track-copy"><strong>{current.title}</strong><span>{current.primaryArtist.name}<small className="mini-playback-state">{playbackLabel}</small></span></div>
        </div>
        <div className="mini-playback">
          <div className="mini-controls">
            <button className={shuffle ? "control-active" : ""} type="button" aria-label={`Shuffle ${shuffle ? "on" : "off"}`} aria-pressed={shuffle} onClick={toggleShuffle}><Shuffle size={16} aria-hidden="true" /></button>
            <button type="button" aria-label="Previous track" onClick={previousTrack}><SkipBack size={18} fill="currentColor" aria-hidden="true" /></button>
            <button className="play-toggle" type="button" aria-label={playing ? "Pause" : "Play"} onClick={togglePlayback} disabled={loading}>{loading ? <LoaderCircle className="is-spinning" size={19} /> : playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" />}</button>
            <button type="button" aria-label="Next track" onClick={nextTrack}><SkipForward size={18} fill="currentColor" aria-hidden="true" /></button>
            <button className={repeat !== "off" ? "control-active" : ""} type="button" aria-label={`Repeat ${repeat}`} aria-pressed={repeat !== "off"} onClick={cycleRepeat}>{repeat === "one" ? <Repeat1 size={16} aria-hidden="true" /> : <Repeat size={16} aria-hidden="true" />}</button>
          </div>
          <div className="mini-progress">
            <span>{formattedPosition}</span>
            <input aria-label="Seek audio" type="range" min={0} max={maxDuration} step={1} value={Math.min(position, maxDuration)} onChange={(event) => {
              const value = Number(event.currentTarget.value);
              setPosition(value);
              if (audioRef.current) audioRef.current.currentTime = value;
            }} />
            <span>{formatTime(maxDuration)}</span>
          </div>
        </div>
        <div className="mini-tools">
          <label className="volume-control"><button type="button" onClick={toggleMute} aria-label={volume === 0 ? "Unmute audio" : "Mute audio"}>{volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}</button><input aria-label="Volume" type="range" min={0} max={1} step={0.01} value={volume} onChange={(event) => setVolume(Number(event.currentTarget.value))} /></label>
          <button type="button" aria-label="Toggle queue" aria-expanded={queueOpen} onClick={() => setQueueOpen(!queueOpen)}><ListMusic size={19} aria-hidden="true" /></button>
          <button type="button" aria-label="Toggle lyrics" aria-pressed={lyricsOpen} onClick={() => setLyricsOpen(!lyricsOpen)}><Captions size={18} aria-hidden="true" /></button>
          <button type="button" aria-label="Expand player" onClick={openExpanded}><Maximize2 size={17} aria-hidden="true" /></button>
          <button className="mini-player-dismiss" type="button" aria-label="Close player and clear queue" title="Close player" onClick={clearQueue}><X size={16} aria-hidden="true" /></button>
        </div>
        {error && <div className="mini-player-error" role="status"><span>{error}</span><button type="button" disabled={loading} onClick={() => void startPlayback()}>Try again</button></div>}
      </div>
    </>
  );
}

function PlayerControls(props: {
  playing: boolean;
  loading: boolean;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  position: number;
  duration: number;
  volume: number;
  formattedPosition: string;
  sleepTimerMode: ReturnType<typeof usePlayerStore.getState>["sleepTimerMode"];
  onToggle: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onShuffle: () => void;
  onRepeat: () => void;
  onSeek: (value: number) => void;
  onVolume: (value: number) => void;
  onToggleMute: () => void;
  onSleepTimer: (mode: ReturnType<typeof usePlayerStore.getState>["sleepTimerMode"]) => void;
}) {
  return <>
    <div className="expanded-controls">
      <button className={props.shuffle ? "control-active" : ""} type="button" aria-pressed={props.shuffle} aria-label="Toggle shuffle" onClick={props.onShuffle}><Shuffle size={17} aria-hidden="true" /></button>
      <button type="button" aria-label="Previous track" onClick={props.onPrevious}><SkipBack size={19} fill="currentColor" aria-hidden="true" /></button>
      <button className="play-toggle" type="button" aria-label={props.playing ? "Pause" : "Play"} disabled={props.loading} onClick={props.onToggle}>{props.loading ? <LoaderCircle className="is-spinning" size={21} /> : props.playing ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />}</button>
      <button type="button" aria-label="Next track" onClick={props.onNext}><SkipForward size={19} fill="currentColor" aria-hidden="true" /></button>
      <button className={props.repeat !== "off" ? "control-active" : ""} type="button" aria-pressed={props.repeat !== "off"} aria-label={`Repeat ${props.repeat}`} onClick={props.onRepeat}>{props.repeat === "one" ? <Repeat1 size={17} aria-hidden="true" /> : <Repeat size={17} aria-hidden="true" />}</button>
    </div>
    <div className="expanded-progress"><span>{props.formattedPosition}</span><input aria-label="Seek audio" type="range" min={0} max={props.duration} value={Math.min(props.position, props.duration)} onChange={(event) => props.onSeek(Number(event.currentTarget.value))} /><span>{formatTime(props.duration)}</span></div>
    <div className="expanded-volume">
      <button type="button" className="expanded-mute-button" onClick={props.onToggleMute} aria-label={props.volume === 0 ? "Unmute audio" : "Mute audio"}>
        {props.volume === 0 ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
        <span>Volume</span>
      </button>
      <input aria-label="Volume" type="range" min={0} max={1} step={0.01} value={props.volume} onChange={(event) => props.onVolume(Number(event.currentTarget.value))} />
    </div>
    <div className="expanded-sleep-timer">
      <span id="expanded-sleep-timer-label"><MoonStar size={14} aria-hidden="true" /> Sleep timer</span>
      <SelectField
        aria-labelledby="expanded-sleep-timer-label"
        size="sm"
        tone="dark"
        className="expanded-sleep-select"
        value={props.sleepTimerMode}
        onValueChange={(value) => props.onSleepTimer(value as ReturnType<typeof usePlayerStore.getState>["sleepTimerMode"])}
        options={[
          { value: "off", label: "Off" },
          { value: "15", label: "15 minutes" },
          { value: "30", label: "30 minutes" },
          { value: "45", label: "45 minutes" },
          { value: "60", label: "60 minutes" },
          { value: "end", label: "End of current track" },
        ]}
      />
    </div>
  </>;
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function waitForAudioMetadata(audio: HTMLAudioElement) {
  if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error("Audio is taking too long to load.")), 15_000);
    const loaded = () => { window.clearTimeout(timeout); cleanup(); resolve(); };
    const failed = () => { window.clearTimeout(timeout); cleanup(); reject(new Error("Audio could not be loaded.")); };
    const cleanup = () => {
      audio.removeEventListener("loadedmetadata", loaded);
      audio.removeEventListener("error", failed);
    };
    audio.addEventListener("loadedmetadata", loaded, { once: true });
    audio.addEventListener("error", failed, { once: true });
  });
}
