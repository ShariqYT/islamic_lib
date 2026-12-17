"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PlayerTrack } from "@/lib/player/types";
import { showToast } from "@/app/ui/toast-viewport";
import { useRemotePlayback } from "@/app/player/use-remote-playback";
import { useSession } from "next-auth/react";
import { usePlayerStore } from "@/lib/player/store";
import { isSleepTimerExpired } from "@/lib/player/sleep-timer";
import { getOfflineTrack } from "@/lib/player/offline-library";
import { hasPermission } from "@/lib/auth/permissions";
import { requestListenAccess } from "@/app/player/listen-gate";
import { PlayerUiContext, type PlayerPanel, type PlayerUi } from "@/app/player/player-context";
import { useEqualizer } from "@/app/player/use-equalizer";
import { useArtworkHue } from "@/app/player/use-artwork-hue";
import { MiniPlayer } from "@/app/player/mini-player";
import dynamic from "next/dynamic";

// The full-screen player and side drawers (and GSAP with them) load only once a listener actually has a
// track in the player, keeping them out of every page's startup JavaScript — important on low-end phones.
const loadNowPlaying = () => import("@/app/player/now-playing");
const NowPlayingSheet = dynamic(() => loadNowPlaying().then((module) => module.NowPlayingSheet), { ssr: false });
const PlayerDrawer = dynamic(() => loadNowPlaying().then((module) => module.PlayerDrawer), { ssr: false });

export function PlayerShell() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const lastPersistedSecond = useRef(-1);
  const historySessionRef = useRef<{ trackId: string; sessionId: string } | null>(null);
  const offlineObjectUrlRef = useRef<string | null>(null);
  const queue = usePlayerStore((state) => state.queue);
  const currentIndex = usePlayerStore((state) => state.currentIndex);
  const current = queue[currentIndex] ?? null;
  const currentId = current?.id;
  const currentSlug = current?.slug;
  const artworkHue = useArtworkHue(current?.artworkUrl, current?.title ?? "");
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
  const playIndex = usePlayerStore((state) => state.playIndex);
  const moveToPlayNext = usePlayerStore((state) => state.moveToPlayNext);
  const removeFromQueue = usePlayerStore((state) => state.removeFromQueue);
  const moveQueueItem = usePlayerStore((state) => state.moveQueueItem);
  const clearQueue = usePlayerStore((state) => state.clearQueue);
  const autoplay = usePlayerStore((state) => state.autoplay);
  const setAutoplay = usePlayerStore((state) => state.setAutoplay);
  const continueWith = usePlayerStore((state) => state.continueWith);
  const seekRequest = usePlayerStore((state) => state.seekRequest);
  const consumeSeekRequest = usePlayerStore((state) => state.consumeSeekRequest);
  const updatedAt = usePlayerStore((state) => state.updatedAt);
  const serverUpdatedAt = usePlayerStore((state) => state.serverUpdatedAt);
  const syncedUserId = usePlayerStore((state) => state.syncedUserId);
  const hydrateSyncedState = usePlayerStore((state) => state.hydrateSyncedState);
  const { data: authSession, status: sessionStatus } = useSession();
  // Only accounts with a personal library sync playback and record listening history;
  // skipping the requests for everyone else avoids guaranteed 401/403 responses.
  const sessionRole = authSession?.user?.role;
  const canSyncLibrary = sessionStatus === "authenticated" && Boolean(sessionRole && hasPermission(sessionRole, "library:manage-own"));
  const signedOut = sessionStatus === "unauthenticated";
  const resetPlayer = usePlayerStore((state) => state.resetPlayer);

  // Warm the full-screen player's code during idle time once there is something to open.
  const hasCurrentTrack = Boolean(current) && !signedOut;
  useEffect(() => {
    if (!hasCurrentTrack) return;
    const idle = typeof window.requestIdleCallback === "function";
    const handle = idle ? window.requestIdleCallback(() => void loadNowPlaying(), { timeout: 4000 }) : window.setTimeout(() => void loadNowPlaying(), 2000);
    return () => { if (idle) window.cancelIdleCallback(handle); else window.clearTimeout(handle); };
  }, [hasCurrentTrack]);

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
  const sheetTrigger = useRef<HTMLElement | null>(null);
  const restoreSheetFocus = useCallback(() => { if (sheetTrigger.current?.isConnected) sheetTrigger.current.focus({ preventScroll: true }); }, []);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMounted, setSheetMounted] = useState(false);
  const [sheetPanel, setSheetPanel] = useState<PlayerPanel | null>(null);
  const [drawer, setDrawer] = useState<PlayerPanel | null>(null);
  const [drawerClosing, setDrawerClosing] = useState(false);
  const drawerTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(drawerTimer.current), []);
  const openDrawer = useCallback((panel: PlayerPanel) => {
    clearTimeout(drawerTimer.current);
    setDrawerClosing(false);
    setDrawer(panel);
  }, []);
  const closeDrawer = useCallback(() => {
    clearTimeout(drawerTimer.current);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setDrawer(null); setDrawerClosing(false); return; }
    setDrawerClosing(true);
    drawerTimer.current = setTimeout(() => { setDrawer(null); setDrawerClosing(false); }, 400);
  }, []);
  const [lyricsClock, setLyricsClock] = useState<{ trackId: string | undefined; position: number }>({ trackId: undefined, position: 0 });
  const lyricsVisible = drawer === "lyrics" || (sheetOpen && (sheetPanel === "lyrics" || sheetPanel === null));
  const playerSyncReady = useRef(false);
  const playerSyncTimer = useRef<number | null>(null);
  const sourceIsCurrent = Boolean(currentId && mediaSource?.trackId === currentId);
  const sourceUrl = sourceIsCurrent ? mediaSource?.url ?? "" : "";
  const lyricsPosition = lyricsClock.trackId === currentId ? lyricsClock.position : position;
  const equalizer = useEqualizer(audioRef, sourceUrl, setPosition);
  const audioKey = `${currentId ?? "empty"}-${equalizer.active ? "eq" : "direct"}`;
  const cast = useRemotePlayback(audioRef, audioKey);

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
      // Listening needs an account, so a queue on an unclaimed device was started after signing in —
      // keep it (and push it) instead of replacing it with an older server copy.
      if (local.syncedUserId === null && local.queue.length > 0 && local.updatedAt > remoteUpdatedAt) {
        usePlayerStore.getState().adoptSyncedUser(result.userId, remoteUpdatedAt);
        playerSyncReady.current = true;
        return;
      }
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
  }, [refreshSyncedPlayer, canSyncLibrary]);

  useEffect(() => {
    if (!canSyncLibrary) return;
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void refreshSyncedPlayer();
    };
    // Refresh when the listener returns, rather than polling while the tab is idle.
    window.addEventListener("focus", refreshWhenVisible);
    return () => {
      window.removeEventListener("focus", refreshWhenVisible);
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
  }, [playing, sourceUrl, volume, setPlaying, audioKey]);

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
      album: "IslamicLib",
      artwork: current.artworkUrl
        ? [{ src: new URL(current.artworkUrl, window.location.origin).toString(), sizes: "512x512" }]
        : [{ src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" }],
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

  const maxDuration = Math.max(1, duration || current?.durationSeconds || 1);

  const openSheet = useCallback((panel: PlayerPanel | null = null) => {
    // Capture before the mini player becomes inert and the browser clears focus.
    sheetTrigger.current = document.activeElement as HTMLElement | null;
    setSheetPanel(panel);
    clearTimeout(drawerTimer.current);
    setDrawerClosing(false);
    setDrawer(null);
    setSheetMounted(true);
    setSheetOpen(true);
  }, []);

  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const onSheetClosed = useCallback(() => setSheetMounted(false), []);

  async function startPlayback() {
    if (!current || !currentId || !currentSlug) return;
    setLoading(true);
    setError("");
    try {
      const existing = audioRef.current;
      if (existing && sourceUrl && existing.src === sourceUrl && !existing.error && existing.readyState >= HTMLMediaElement.HAVE_METADATA) {
        await existing.play();
        setPlaying(true);
        return;
      }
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
    if (nextState.currentIndex === previousIndex && !nextState.playing) {
      if (nextState.autoplay && current) void continueWithSimilar(current.id, nextState.queue.map((track) => track.id));
      else setError("Queue finished.");
    }
  }

  /** Autoplay: when the queue runs out, keep going with recordings like the last one. */
  async function continueWithSimilar(afterId: string, heardIds: string[]) {
    try {
      const params = new URLSearchParams({ after: afterId, limit: "5", exclude: heardIds.slice(-200).join(",") });
      const response = await fetch(`/api/catalog/autoplay?${params.toString()}`, { cache: "no-store" });
      const result: { items?: PlayerTrack[] } = await response.json().catch(() => ({}));
      const items = response.ok ? result.items ?? [] : [];
      if (!items.length) {
        setError("Queue finished.");
        return;
      }
      continueWith(items);
      showToast("Autoplay is on", "info", { description: `Continuing with ${items[0].title} and ${items.length - 1 === 1 ? "1 more" : `${items.length - 1} more`} like it.` });
    } catch {
      setError("Queue finished.");
    }
  }

  const seek = useCallback((value: number) => {
    setPosition(value);
    setLyricsClock({ trackId: currentId, position: value });
    if (audioRef.current) audioRef.current.currentTime = value;
  }, [currentId, setPosition]);

  // Rebuilt every render: the position ticks each second anyway, so memoising would not save work.
  const ui: PlayerUi | null = current ? {
    current,
    queue,
    currentIndex,
    playing,
    loading,
    buffering,
    error,
    position,
    audioRef,
    audioKey,
    duration: maxDuration,
    volume,
    shuffle,
    repeat,
    sleepTimerMode,
    sleepTimerEndsAt,
    lyricsPosition,
    artworkHue,
    equalizer,
    canUseLibrary: canSyncLibrary,
    toggle: togglePlayback,
    previous: previousTrack,
    next: nextTrack,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    setSleepTimer: setSleepTimerMode,
    retry: () => void startPlayback(),
    playIndex,
    removeIndex: removeFromQueue,
    moveItem: moveQueueItem,
    playNext: moveToPlayNext,
    clearQueue,
    autoplay,
    setAutoplay,
    cast,
    sheetOpen,
    openSheet,
    closeSheet,
    drawer: drawerClosing ? null : drawer,
    openDrawer,
    closeDrawer,
  } : null;

  const audioElement = (
    <audio
      key={audioKey}
      ref={audioRef}
      crossOrigin={equalizer.active ? "anonymous" : undefined}
      preload="metadata"
      x-webkit-airplay="allow"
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
        if (lyricsVisible && Math.abs(currentTime - lyricsPosition) >= 0.2) setLyricsClock({ trackId: currentId, position: currentTime });
        if (second !== lastPersistedSecond.current) {
          lastPersistedSecond.current = second;
          setPosition(currentTime);
        }
      }}
      onWaiting={() => setBuffering(true)}
      onPlaying={() => setBuffering(false)}
      onCanPlay={() => setBuffering(false)}
      onEnded={handleEnded}
      onError={() => {
        if (equalizer.active) { equalizer.fallback(); return; }
        if (playing) setError("Audio link expired or unavailable. Press Play to refresh it.");
      }}
    />
  );

  if (!current || signedOut) return audioElement;

  return (
    <PlayerUiContext.Provider value={ui as PlayerUi}>
      {audioElement}
      {sheetMounted ? <NowPlayingSheet open={sheetOpen} panel={sheetPanel} onPanel={setSheetPanel} onClose={closeSheet} onClosed={onSheetClosed} onRestoreFocus={restoreSheetFocus} /> : null}
      {drawer && !sheetMounted ? <PlayerDrawer panel={drawer} closing={drawerClosing} onPanel={setDrawer} onClose={closeDrawer} /> : null}
      <MiniPlayer hidden={sheetOpen} />
    </PlayerUiContext.Provider>
  );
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
