/**
 * Audio engine — thin wrapper around expo-audio (background playback on
 * Android via setAudioModeAsync). The Kotlin app used Media3/ExoPlayer;
 * here the heavy lifting is done by the platform player underneath
 * expo-audio. Everything risky is isolated in this file so version drift
 * is fixed in one place.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
} from 'expo-audio';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addListenSeconds, addPlay } from '../stats';

export type PlayerSource =
  | { type: 'local'; uri: string }
  | { type: 'remote'; url: string };

export interface PlayerTrack {
  id: string;
  title: string;
  artist: string;
  /** ms */
  durationMs: number;
  source: PlayerSource;
  seed: string;
}

export type RepeatMode = 'off' | 'all' | 'one';

interface PlayerContextValue {
  queue: PlayerTrack[];
  currentIndex: number;
  currentTrack: PlayerTrack | null;
  isPlaying: boolean;
  positionSec: number;
  durationSec: number;
  repeatMode: RepeatMode;
  shuffle: boolean;
  expanded: boolean;
  setExpanded: (v: boolean) => void;
  playQueue: (tracks: PlayerTrack[], startIndex: number) => void;
  playTrack: (track: PlayerTrack) => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  seekTo: (seconds: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  /** Drag-and-drop reorder from the queue view. */
  reorderQueue: (from: number, to: number) => void;
  /** Jump straight to a track in the loaded queue. */
  playAt: (index: number) => void;
  /** Playback speed (1, 1.25, 1.5, 2). Persisted per session only. */
  speed: number;
  cycleSpeed: () => void;
  /** 0–1 playback volume applied to the engine. */
  volume: number;
  setVolume: (v: number) => void;
  /** Seconds left on the sleep timer, or null when off. */
  sleepTimerSec: number | null;
  cycleSleepTimer: () => void;
  pause: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside <PlayerProvider>');
  return ctx;
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [queue, setQueue] = useState<PlayerTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionSec, setPositionSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [shuffle, setShuffle] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [volume, setVolumeState] = useState(1);
  const [sleepTimerSec, setSleepTimerSec] = useState<number | null>(null);
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  const playerRef = useRef<AudioPlayer | null>(null);
  const shuffleOrder = useRef<number[]>([]);
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;
  const repeatModeRef = useRef(repeatMode);
  repeatModeRef.current = repeatMode;
  const positionSecRef = useRef(positionSec);
  positionSecRef.current = positionSec;
  const queueRef = useRef<PlayerTrack[]>([]);
  queueRef.current = queue;
  const shuffleRef = useRef(shuffle);
  shuffleRef.current = shuffle;
  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  useEffect(() => {
    // doNotMix + lock screen active => sustained background playback on Android
    // (OS limitation otherwise stops audio after ~3 minutes in background).
    setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'doNotMix',
      allowsRecording: false,
      shouldPlayInBackground: true,
    }).catch((e) => {
      console.warn('[IslamicLib] setAudioModeAsync failed', e);
    });
    return () => {
      playerRef.current?.remove();
      playerRef.current = null;
    };
  }, []);

  const attachListener = useCallback((player: AudioPlayer) => {
    player.addListener('playbackStatusUpdate', (status: any) => {
      if (!status) return;
      if (typeof status.currentTime === 'number') setPositionSec(status.currentTime);
      if (typeof status.duration === 'number' && status.duration > 0) setDurationSec(status.duration);
      if (typeof status.playing === 'boolean') setIsPlaying(status.playing);
      if (status.didJustFinish) {
        const track = currentTrackRef.current;
        if (track) {
          addPlay(track).catch(() => {});
          addListenSeconds(track, status.duration ?? track.durationMs / 1000).catch(() => {});
        }
        handleFinish();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentTrackRef = useRef(currentTrack);
  currentTrackRef.current = currentTrack;

  // Accumulate listening time in 15s ticks while playing.
  useEffect(() => {
    if (!isPlaying) return;
    const track = currentTrackRef.current;
    const t = setInterval(() => {
      const tr = currentTrackRef.current;
      if (tr) addListenSeconds(tr, 15).catch(() => {});
    }, 15000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, currentTrack?.id]);

  const loadAndPlay = useCallback(
    (track: PlayerTrack) => {
      const uri = track.source.type === 'local' ? track.source.uri : track.source.url;
      try {
        if (!playerRef.current) {
          playerRef.current = createAudioPlayer({ uri });
          attachListener(playerRef.current);
        } else {
          (playerRef.current as any).replace({ uri });
        }
        setPositionSec(0);
        setDurationSec(track.durationMs / 1000);
        try {
          playerRef.current.setPlaybackRate(speedRef.current);
          playerRef.current.volume = volumeRef.current;
        } catch {
          /* rate/volume are best-effort on every platform */
        }
        playerRef.current.play();
        try {
          playerRef.current?.setActiveForLockScreen?.(true, {
            title: track.title,
            artist: track.artist,
            albumTitle: 'IslamicLib Player',
          });
        } catch {
          /* lock screen controls are best-effort */
        }
        AsyncStorage.setItem('fl.last_track', JSON.stringify(track)).catch(() => {});
      } catch (e) {
        console.warn('[IslamicLib] player load failed', e);
      }
    },
    [attachListener],
  );

  const pickNextIndex = useCallback(
    (from: number, direction: 1 | -1, len: number, shuffled: boolean): number => {
      if (len <= 0) return -1;
      if (shuffled) {
        if (shuffleOrder.current.length !== len) {
          shuffleOrder.current = Array.from({ length: len }, (_, i) => i).sort(() => Math.random() - 0.5);
        }
        const pos = shuffleOrder.current.indexOf(from);
        const nextPos = (pos + direction + len) % len;
        return shuffleOrder.current[nextPos];
      }
      return (from + direction + len) % len;
    },
    [],
  );

  const playQueue = useCallback(
    (tracks: PlayerTrack[], startIndex: number) => {
      setQueue(tracks);
      const idx = Math.max(0, Math.min(startIndex, tracks.length - 1));
      setCurrentIndex(idx);
      shuffleOrder.current = [];
      if (tracks[idx]) loadAndPlay(tracks[idx]);
    },
    [loadAndPlay],
  );

  const playTrack = useCallback(
    (track: PlayerTrack) => {
      const insertAt = queueRef.current.length;
      setQueue((prev) => [...prev, track]);
      setCurrentIndex(insertAt);
      loadAndPlay(track);
    },
    [loadAndPlay],
  );

  const handleFinish = useCallback(() => {
    const mode = repeatModeRef.current;
    if (mode === 'one') {
      const tr = currentTrackRef.current;
      if (tr) loadAndPlay(tr);
      return;
    }
    const idx = currentIndexRef.current;
    const len = queueRef.current.length;
    if (len === 0) {
      setCurrentIndex(-1);
      return;
    }
    let nextIdx: number;
    if (mode === 'all') {
      nextIdx = pickNextIndex(idx, 1, len, shuffleRef.current);
    } else {
      nextIdx = idx + 1;
      if (nextIdx >= len) return; // end of queue — stay on the last track
    }
    const tr = queueRef.current[nextIdx];
    setCurrentIndex(nextIdx);
    if (tr) loadAndPlay(tr);
  }, [loadAndPlay, pickNextIndex]);

  const toggle = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    try {
      if (isPlaying) player.pause();
      else player.play();
    } catch (e) {
      console.warn('[IslamicLib] toggle failed', e);
    }
  }, [isPlaying]);

  const seekTo = useCallback((seconds: number) => {
    try {
      Promise.resolve((playerRef.current as any)?.seekTo?.(seconds)).catch(() => {});
      setPositionSec(seconds);
    } catch {
      /* best effort */
    }
  }, []);

  const next = useCallback(() => {
    const idx = currentIndexRef.current;
    const len = queueRef.current.length;
    if (idx < 0 || len === 0) return;
    const nextIdx = pickNextIndex(idx, 1, len, shuffleRef.current);
    const tr = queueRef.current[nextIdx];
    setCurrentIndex(nextIdx);
    if (tr) loadAndPlay(tr);
  }, [loadAndPlay, pickNextIndex]);

  const previous = useCallback(() => {
    const idx = currentIndexRef.current;
    const len = queueRef.current.length;
    if (idx < 0 || len === 0) return;
    // Standard behavior: restart track if >3s in, else go to previous.
    if (positionSecRef.current > 3) {
      const tr = queueRef.current[idx];
      if (tr) loadAndPlay(tr);
      return;
    }
    const prevIdx = pickNextIndex(idx, -1, len, shuffleRef.current);
    const tr = queueRef.current[prevIdx];
    setCurrentIndex(prevIdx);
    if (tr) loadAndPlay(tr);
  }, [loadAndPlay, pickNextIndex]);

  const reorderQueue = useCallback((from: number, to: number) => {
    if (from === to) return;
    const len = queueRef.current.length;
    if (from < 0 || to < 0 || from >= len || to >= len) return;
    setQueue((prev) => {
      const nextArr = [...prev];
      const [moved] = nextArr.splice(from, 1);
      nextArr.splice(to, 0, moved);
      return nextArr;
    });
    // Keep the playing track pinned to its new position.
    setCurrentIndex((idx) => {
      if (idx === from) return to;
      if (from < idx && to >= idx) return idx - 1;
      if (from > idx && to <= idx) return idx + 1;
      return idx;
    });
    shuffleOrder.current = [];
  }, []);

  const playAt = useCallback(
    (index: number) => {
      const len = queueRef.current.length;
      if (index < 0 || index >= len) return;
      const tr = queueRef.current[index];
      setCurrentIndex(index);
      shuffleOrder.current = [];
      if (tr) loadAndPlay(tr);
    },
    [loadAndPlay],
  );

  // Sleep timer — pauses playback when the countdown runs out.
  useEffect(() => {
    if (sleepTimerSec == null) return;
    if (sleepTimerSec <= 0) {
      try {
        playerRef.current?.pause();
      } catch {
        /* best effort */
      }
      setSleepTimerSec(null);
      return;
    }
    const timer = setInterval(() => setSleepTimerSec((s) => (s == null ? null : s - 1)), 1000);
    return () => clearInterval(timer);
  }, [sleepTimerSec]);

  const cycleSleepTimer = useCallback(() => {
    setSleepTimerSec((current) => {
      if (current == null) return 15 * 60;
      const steps = [15 * 60, 30 * 60, 45 * 60, 60 * 60];
      const idx = steps.indexOf(current);
      if (idx === -1) return steps[0];
      if (idx === steps.length - 1) return null;
      return steps[idx + 1];
    });
  }, []);

  const cycleSpeed = useCallback(() => {
    setSpeed((current) => {
      const steps = [1, 1.25, 1.5, 2];
      const idx = steps.indexOf(current);
      const next = steps[(idx + 1) % steps.length];
      try {
        playerRef.current?.setPlaybackRate(next);
      } catch {
        /* best effort */
      }
      return next;
    });
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    try {
      if (playerRef.current) playerRef.current.volume = clamped;
    } catch {
      /* best effort */
    }
  }, []);

  const pause = useCallback(() => {
    try {
      playerRef.current?.pause();
    } catch {
      /* best effort */
    }
  }, []);

  const toggleShuffle = useCallback(() => {
    shuffleOrder.current = [];
    setShuffle((v) => !v);
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'));
  }, []);

  const value = useMemo<PlayerContextValue>(
    () => ({
      queue,
      currentIndex,
      currentTrack,
      isPlaying,
      positionSec,
      durationSec,
      repeatMode,
      shuffle,
      expanded,
      setExpanded,
      playQueue,
      playTrack,
      toggle,
      next,
      previous,
      seekTo,
      toggleShuffle,
      cycleRepeat,
      reorderQueue,
      playAt,
      speed,
      cycleSpeed,
      volume,
      setVolume,
      sleepTimerSec,
      cycleSleepTimer,
      pause,
    }),
    [
      queue, currentIndex, currentTrack, isPlaying, positionSec, durationSec,
      repeatMode, shuffle, expanded, playQueue, playTrack, toggle, next,
      previous, seekTo, toggleShuffle, cycleRepeat, reorderQueue, playAt,
      speed, cycleSpeed, volume, setVolume, sleepTimerSec, cycleSleepTimer, pause,
    ],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}
