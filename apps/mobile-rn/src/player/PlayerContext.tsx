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
import { Alert, DeviceEventEmitter } from 'react-native';
import { addListenSeconds, addPlay } from '../stats';
import { makePlaybackQueue } from './playbackQueue';
import { useSession } from '../auth/SessionContext';
import { useCastPlayback } from '../components/CastPlayback';
import {
  artworkUrl,
  getMediaUrl,
  getPlayerState,
  savePlayerState,
  startHistorySession,
  updateHistorySession,
} from '../api';
import {
  clampGain,
  EQ_PRESETS,
  loadEq,
  matchPreset,
  saveEq,
  type EqSnapshot,
} from '../eq';
import { VISUALIZER_MODES, type VisualizerMode } from '../components/AudioVisualizer';
import {
  getPlaybackSeconds,
  resetPlaybackSeconds,
  setPlaybackSeconds,
} from './playbackClock';

const LOCAL_SESSION_KEY = 'il.player_session.v1';
const VIZ_KEY = 'il.viz.v1';
const SNAPSHOTS_KEY = 'il.queue_snapshots.v1';
const SOUND_MODE_KEY = 'il.sound_mode.v1';

export type SoundModeId = 'normal' | 'vocals' | 'warm' | 'clear' | 'spacious' | 'bass';

export interface QueueSnapshot {
  id: string;
  name: string;
  tracks: PlayerTrack[];
  createdAt: number;
}

/** RFC 4122 v4 id — Math.random is fine for opaque session ids. */
function genUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export type PlayerSource =
  | { type: 'local'; uri: string }
  /** `url` may be omitted for catalog tracks — the engine resolves a fresh
   *  signed streaming URL from `slug` at play time. */
  | { type: 'remote'; url?: string; slug?: string };

export interface PlayerTrack {
  id: string;
  title: string;
  artist: string;
  /** ms */
  durationMs: number;
  source: PlayerSource;
  seed: string;
  /** Trusted catalog artwork URL; absent for local recordings without artwork. */
  artworkUrl?: string | null;
  /** Catalog identity — set for online tracks and listening sync. */
  onlineId?: string;
  onlineSlug?: string;
}

export type RepeatMode = 'off' | 'all' | 'one';

interface PlayerContextValue {
  queue: PlayerTrack[];
  currentIndex: number;
  currentTrack: PlayerTrack | null;
  isPlaying: boolean;
  durationSec: number;
  /** Live playhead in seconds (non-reactive read; UI should use
   *  `usePlaybackSeconds()` from `player/playbackClock`). */
  getPosition: () => number;
  repeatMode: RepeatMode;
  shuffle: boolean;
  expanded: boolean;
  setExpanded: (v: boolean) => void;
  playQueue: (tracks: PlayerTrack[], startIndex: number, initialPositionSec?: number) => void;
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
  /** Playback speed (0.5–2). */
  speed: number;
  cycleSpeed: () => void;
  setSpeedValue: (speed: number) => void;
  /** 0–1 playback volume applied to the engine. */
  volume: number;
  setVolume: (v: number) => void;
  /** Seconds left on the sleep timer, or null when off. */
  sleepTimerSec: number | null;
  cycleSleepTimer: () => void;
  pause: () => void;
  /** 5-band Equalizer state + actions (desktop parity). */
  eq: EqSnapshot;
  setEqBand: (index: number, gain: number) => void;
  applyEqPreset: (name: string) => void;
  setEqEnabled: (enabled: boolean) => void;
  resetEq: () => void;
  /** Visualizer style (Spectrum, Mirror, Waveform, Halo, Nebula, NCS). */
  vizMode: VisualizerMode;
  setVizMode: (mode: VisualizerMode) => void;
  cycleVizMode: () => void;
  /** Sound Modes & Queue Snapshots & Hearing Protection (Desktop parity). */
  soundMode: SoundModeId;
  setSoundMode: (mode: SoundModeId) => void;
  queueSnapshots: QueueSnapshot[];
  saveQueueSnapshot: (name?: string) => void;
  loadQueueSnapshot: (id: string) => void;
  deleteQueueSnapshot: (id: string) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;
  addToQueue: (track: PlayerTrack) => void;
  earWarningVisible: boolean;
  dismissEarWarning: () => void;
  lowerToSafeVolume: () => void;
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
  const [durationSec, setDurationSec] = useState(0);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [shuffle, setShuffle] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [volume, setVolumeState] = useState(1);
  const [sleepTimerSec, setSleepTimerSec] = useState<number | null>(null);
  const [eq, setEq] = useState<EqSnapshot>({
    enabled: false,
    preset: 'Flat',
    bands: [0, 0, 0, 0, 0],
  });
  const [vizMode, setVizModeState] = useState<VisualizerMode>('Spectrum');
  const [soundMode, setSoundModeState] = useState<SoundModeId>('normal');
  const [queueSnapshots, setQueueSnapshots] = useState<QueueSnapshot[]>([]);
  const [earWarningVisible, setEarWarningVisible] = useState(false);
  const earDismissedRef = useRef(false);
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  const session = useSession();
  const cast = useCastPlayback();
  const castConnected = cast?.connected ?? false;
  const castLoadMedia = cast?.loadMedia;
  const castPlay = cast?.play;
  const castPause = cast?.pause;
  const castStop = cast?.stop;
  const castSeek = cast?.seek;
  const castSetVolume = cast?.setVolume;
  const castSetSpeed = cast?.setSpeed;
  const signedIn = session.signedIn;
  const playerRef = useRef<AudioPlayer | null>(null);
  const castConnectionRef = useRef(false);
  const castPositionRef = useRef(0);
  const castWasPlayingRef = useRef(false);
  const castPlayerStateRef = useRef<string | null>(null);
  const loadSeqRef = useRef(0);
  const lastPositionWriteRef = useRef(0);
  const historyRef = useRef<{ sessionId: string; onlineId: string } | null>(null);
  const shuffleOrder = useRef<number[]>([]);
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;
  const repeatModeRef = useRef(repeatMode);
  repeatModeRef.current = repeatMode;
  /** Mirrors the external clock so callbacks can read the live playhead. */
  const positionSecRef = useRef(0);
  /**
   * Single write path for the playhead: keeps the ref in sync for callbacks
   * and pushes the value into the external clock that only the seek bars
   * subscribe to. Deliberately does **not** touch context state — doing so
   * re-rendered all 12 `usePlayer()` consumers four times a second.
   */
  const writePosition = useCallback((seconds: number) => {
    const value = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
    positionSecRef.current = value;
    setPlaybackSeconds(value);
  }, []);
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
    loadEq(false)
      .then(setEq)
      .catch(() => {});
    AsyncStorage.getItem(VIZ_KEY)
      .then((saved) => {
        if (saved && (VISUALIZER_MODES as readonly string[]).includes(saved)) {
          setVizModeState(saved as VisualizerMode);
        }
      })
      .catch(() => {});
    AsyncStorage.getItem(SNAPSHOTS_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw) as QueueSnapshot[];
          if (Array.isArray(parsed)) setQueueSnapshots(parsed);
        }
      })
      .catch(() => {});
    AsyncStorage.getItem(SOUND_MODE_KEY)
      .then((saved) => {
        if (saved) setSoundModeState(saved as SoundModeId);
      })
      .catch(() => {});
    return () => {
      playerRef.current?.remove();
      playerRef.current = null;
      resetPlaybackSeconds();
    };
  }, []);

  const attachListener = useCallback((player: AudioPlayer) => {
    player.addListener('playbackStatusUpdate', (status: any) => {
      if (!status) return;
      if (typeof status.currentTime === 'number') {
        // Coalesce the engine's high-frequency updates into ~10 Hz clock
        // writes. Only the seek bars subscribe, so this costs no re-renders
        // anywhere else in the tree.
        const next = status.currentTime;
        const last = lastPositionWriteRef.current;
        if (Math.abs(next - last) >= 0.1 || next === 0) {
          lastPositionWriteRef.current = next;
          writePosition(next);
        }
      }
      if (typeof status.duration === 'number' && status.duration > 0) setDurationSec(status.duration);
      if (typeof status.playing === 'boolean') setIsPlaying(status.playing);
      if (status.didJustFinish) {
        const track = currentTrackRef.current;
        if (track) {
          addPlay(track).catch(() => {});
        }
        const session = historyRef.current;
        if (session) {
          void updateHistorySession(session.sessionId, Math.floor(status.duration ?? 0), true).catch(() => {});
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

  // Listening-history session for online catalog tracks (desktop parity).
  useEffect(() => {
    // Finalize any previous session before switching.
    const prev = historyRef.current;
    if (prev) {
      void updateHistorySession(prev.sessionId, Math.floor(positionSecRef.current), false).catch(() => {});
      historyRef.current = null;
    }
    const track = currentTrack;
    if (!signedIn || !track?.onlineId) return;
    const sessionId = genUUID();
    historyRef.current = { sessionId, onlineId: track.onlineId };
    void startHistorySession(track.onlineId, sessionId)
      .then(() => DeviceEventEmitter.emit('islamiclib-cloud-library-changed'))
      .catch(() => {});
    const timer = setInterval(() => {
      void updateHistorySession(sessionId, Math.floor(positionSecRef.current), false).catch(() => {});
    }, 15000);
    return () => {
      clearInterval(timer);
      const current = historyRef.current;
      if (current?.sessionId === sessionId) {
        void updateHistorySession(sessionId, Math.floor(positionSecRef.current), false).catch(() => {});
        historyRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrack?.id, signedIn]);

  // Player-state sync (debounced) — all-catalog queues only, like desktop.
  useEffect(() => {
    if (!signedIn || queue.length === 0) return;
    if (queue.some((track) => !track.onlineId)) return;
    const payload = {
      trackIds: queue.map((track) => track.onlineId!) as string[],
      currentIndex: Math.max(0, Math.min(currentIndex, queue.length - 1)),
      positionSeconds: Math.min(Math.floor(positionSecRef.current), 7200),
      volume: Math.min(1, Math.max(0, volumeRef.current)),
      shuffle,
      repeat: repeatMode,
    };
    const timer = setTimeout(() => {
      void savePlayerState(payload).catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [queue, currentIndex, shuffle, repeatMode, signedIn]);

  const loadAndPlay = useCallback(
    (track: PlayerTrack, initialPositionSec = 0, shouldPlay = true) => {
      if (castConnected && track.source.type === 'local') {
        Alert.alert('Local audio stays on this device', 'Disconnect the Cast session to play a recording stored on this phone. Online catalog recordings can play on Cast devices.');
        return;
      }
      const seq = ++loadSeqRef.current;
      // Stop the previous recording while resolving the next one, so a failed
      // source can never keep playing under the new track's title.
      try { playerRef.current?.pause(); playerRef.current?.remove(); } catch { /* already stopped */ }
      playerRef.current = null;
      setIsPlaying(false);
      setDurationSec(0);
      writePosition(0);
      void (async () => {
      let uri: string;
      if (track.source.type === 'local') {
        uri = track.source.uri;
      } else if (track.source.url) {
        uri = track.source.url;
      } else if (track.source.slug) {
        // Resolve a fresh streaming URL when a queued catalog item starts.
        const resolved = await getMediaUrl(track.source.slug).catch(() => null);
        if (seq !== loadSeqRef.current) return; // superseded by a newer tap
        if (!resolved?.url) {
          Alert.alert('Playback unavailable', 'Could not load this recording. Check your connection and sign-in status.');
          return;
        }
        uri = resolved.url;
      } else {
        Alert.alert('Playback unavailable', 'This recording has no audio source.');
        return;
      }
      if (!uri) {
        Alert.alert('Playback unavailable', 'This recording has no audio source.');
        return;
      }
      try {
        if (seq !== loadSeqRef.current) return;
        const startPos = Math.max(0, Number(initialPositionSec) || 0);
        if (castConnected && castLoadMedia) {
          await castLoadMedia({
            url: uri,
            title: track.title,
            artist: track.artist,
            artworkUrl: track.artworkUrl,
            durationSec: track.durationMs / 1000,
            startAtSec: startPos,
            autoplay: shouldPlay,
            speed: speedRef.current,
            volume: volumeRef.current,
          });
          if (seq !== loadSeqRef.current) return;
          lastPositionWriteRef.current = startPos;
          writePosition(startPos);
          setDurationSec(track.durationMs / 1000);
          setIsPlaying(shouldPlay);
          AsyncStorage.setItem('fl.last_track', JSON.stringify(track)).catch(() => {});
          return;
        }
        if (!playerRef.current) {
          playerRef.current = createAudioPlayer({ uri });
          attachListener(playerRef.current);
        } else {
          (playerRef.current as any).replace({ uri });
        }
        lastPositionWriteRef.current = startPos;
        writePosition(startPos);
        setDurationSec(track.durationMs / 1000);
        try {
          playerRef.current.setPlaybackRate(speedRef.current, 'high');
          playerRef.current.volume = volumeRef.current;
          if (startPos > 0.5) {
            playerRef.current.seekTo(startPos);
          }
        } catch {
          /* rate/volume/seek are best-effort on every platform */
        }
        if (shouldPlay) playerRef.current.play();
        else playerRef.current.pause();
        try {
          playerRef.current?.setActiveForLockScreen?.(
            true,
            {
              title: track.title,
              artist: track.artist,
              albumTitle: 'IslamicLib Player',
            },
            {
              showSeekForward: true,
              showSeekBackward: true,
            },
          );
        } catch {
          /* lock screen controls are best-effort */
        }
        AsyncStorage.setItem('fl.last_track', JSON.stringify(track)).catch(() => {});
      } catch (e) {
        console.warn('[IslamicLib] player load failed', e);
        if (seq === loadSeqRef.current) Alert.alert('Playback unavailable', 'Could not play this recording.');
      }
      })().catch((e) => console.warn('[IslamicLib] player load failed', e));
    },
    [attachListener, castConnected, castLoadMedia, writePosition],
  );

  useEffect(() => {
    if (!castConnected) return;
    if (typeof cast?.streamPosition === 'number') {
      castPositionRef.current = cast.streamPosition;
      writePosition(cast.streamPosition);
    }
    if (cast?.mediaState === 'playing' || cast?.mediaState === 'buffering') {
      castWasPlayingRef.current = true;
      setIsPlaying(true);
    } else if (cast?.mediaState === 'paused') {
      castWasPlayingRef.current = false;
      setIsPlaying(false);
    }
  }, [castConnected, cast?.mediaState, cast?.streamPosition, writePosition]);

  useEffect(() => {
    const wasConnected = castConnectionRef.current;
    castConnectionRef.current = castConnected;
    const track = currentTrackRef.current;
    if (!track) return;
    if (castConnected && !wasConnected && track.source.type === 'remote') {
      loadAndPlay(track, positionSecRef.current, isPlaying);
    } else if (castConnected && !wasConnected && track.source.type === 'local') {
      Alert.alert('Local recording stays on this phone', 'Google Cast needs a stream the receiver can reach. Use Device audio for speaker or Bluetooth routing, or choose an online catalog recording to Cast.');
    } else if (!castConnected && wasConnected && track.source.type === 'remote') {
      loadAndPlay(track, castPositionRef.current || positionSecRef.current, castWasPlayingRef.current);
    }
  }, [castConnected, currentTrack?.id, isPlaying, loadAndPlay]);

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
    (tracks: PlayerTrack[], startIndex: number, initialPositionSec = 0) => {
      const context = makePlaybackQueue(tracks, startIndex);
      if (!context) return;
      const { tracks: next, index: idx } = context;
      queueRef.current = next;
      currentIndexRef.current = idx;
      setQueue(next);
      setCurrentIndex(idx);
      shuffleOrder.current = [];
      if (next[idx]) loadAndPlay(next[idx], initialPositionSec);
    },
    [loadAndPlay],
  );

  const playTrack = useCallback((track: PlayerTrack) => {
    playQueue([track], 0);
  }, [playQueue]);

  // Load a track paused at a given position (cross-device restore).
  const loadPaused = useCallback(
    (track: PlayerTrack, positionSeconds: number) => {
      const seq = ++loadSeqRef.current;
      void (async () => {
        let uri: string | null = null;
        if (track.source.type === 'local') uri = track.source.uri;
        else if (track.source.url) uri = track.source.url;
        else if (track.source.slug) {
          const resolved = await getMediaUrl(track.source.slug).catch(() => null);
          if (seq !== loadSeqRef.current) return;
          uri = resolved?.url ?? null;
        }
        if (!uri) return;
        try {
          if (!playerRef.current) {
            playerRef.current = createAudioPlayer({ uri });
            attachListener(playerRef.current);
          } else {
            (playerRef.current as any).replace({ uri });
          }
          lastPositionWriteRef.current = positionSeconds;
          writePosition(positionSeconds);
          setDurationSec(track.durationMs / 1000);
          try {
            playerRef.current.volume = volumeRef.current;
            playerRef.current.setPlaybackRate(speedRef.current, 'high');
          } catch { /* best effort */ }
          try {
            await (playerRef.current as any)?.seekTo?.(positionSeconds);
          } catch { /* best effort */ }
          AsyncStorage.setItem('fl.last_track', JSON.stringify(track)).catch(() => {});
        } catch (e) {
          console.warn('[IslamicLib] restore load failed', e);
        }
      })().catch((e) => console.warn('[IslamicLib] restore load failed', e));
    },
    [attachListener],
  );

  // Local device session restore — keeps the bottom mini player populated
  // where the user left off across app restarts, even offline or signed out.
  const localRestoredRef = useRef(false);
  useEffect(() => {
    if (localRestoredRef.current) return;
    localRestoredRef.current = true;
    AsyncStorage.getItem(LOCAL_SESSION_KEY)
      .then((raw) => {
        if (!raw || queueRef.current.length > 0) return;
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed?.queue) || parsed.queue.length === 0) return;
        const tracks: PlayerTrack[] = parsed.queue;
        const idx = Math.min(Math.max(0, Number(parsed.currentIndex) || 0), tracks.length - 1);
        setQueue(tracks);
        setCurrentIndex(idx);
        if (typeof parsed.volume === 'number') setVolumeState(Math.min(1, Math.max(0, parsed.volume)));
        if (typeof parsed.speed === 'number') setSpeed(Math.min(2, Math.max(0.5, parsed.speed)));
        if (typeof parsed.shuffle === 'boolean') setShuffle(parsed.shuffle);
        if (parsed.repeatMode === 'all' || parsed.repeatMode === 'one' || parsed.repeatMode === 'off') {
          setRepeatMode(parsed.repeatMode);
        }
        const pos = Math.max(0, Number(parsed.positionSec) || 0);
        if (tracks[idx]) loadPaused(tracks[idx], pos);
      })
      .catch(() => {});
  }, [loadPaused]);

  // Persist local player session. Writes are debounced for structural changes
  // and checkpointed every 5 s while playing, so a force-quit resumes within a
  // few seconds while storage writes stay rare (the old every-frame dependency
  // both churned AsyncStorage and kept resetting its own debounce).
  useEffect(() => {
    if (queue.length === 0 || currentIndex < 0) return;
    let cancelled = false;
    const write = () => {
      if (cancelled) return;
      const payload = {
        queue: queue.slice(0, 100),
        currentIndex,
        positionSec: Math.floor(positionSecRef.current),
        volume,
        speed,
        shuffle,
        repeatMode,
      };
      AsyncStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(payload)).catch(() => {});
    };
    const timer = setTimeout(write, 800);
    const checkpoint = isPlaying ? setInterval(write, 5000) : null;
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (checkpoint) clearInterval(checkpoint);
    };
  }, [queue, currentIndex, volume, speed, shuffle, repeatMode, isPlaying]);

  // Cross-session player-state restore (desktop parity): when the signed-in
  // account carries a catalog queue from another device/session, bring it
  // back paused exactly where it left off. Runs at most once per sign-in.
  const restoredRef = useRef(false);
  useEffect(() => {
    if (!signedIn) {
      restoredRef.current = false; // allow the next sign-in to restore again
      return;
    }
    if (restoredRef.current) return;
    if (queueRef.current.length > 0) {
      restoredRef.current = true;
      return;
    }
    restoredRef.current = true;
    let cancelled = false;
    void getPlayerState()
      .then((state) => {
        if (cancelled || !state || state.queue.length === 0) return;
        if (queueRef.current.length > 0) return; // user started local playback meanwhile
        const tracks: PlayerTrack[] = state.queue.map((item) => ({
          id: String(item.id),
          title: String(item.title ?? 'Untitled'),
          artist: String(item.primaryArtist?.name ?? 'Unknown artist'),
          durationMs: Math.max(0, Math.round((item.durationSeconds ?? 0) * 1000)),
          source: { type: 'remote', slug: item.slug },
          seed: `${item.id}|${item.title}`,
          artworkUrl: artworkUrl(item),
          onlineId: String(item.id),
          onlineSlug: item.slug,
        }));
        const idx = Math.min(Math.max(0, state.currentIndex), tracks.length - 1);
        setQueue(tracks);
        setCurrentIndex(idx);
        shuffleOrder.current = [];
        if (typeof state.volume === 'number') setVolume(Math.min(1, Math.max(0, state.volume)));
        setShuffle(Boolean(state.shuffle));
        setRepeatMode(state.repeat === 'all' || state.repeat === 'one' ? state.repeat : 'off');
        const position = Math.min(Math.max(0, state.positionSeconds ?? 0), 7200);
        if (tracks[idx]) loadPaused(tracks[idx], position);
      })
      .catch(() => { /* sync is best-effort */ });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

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
      if (nextIdx >= len) {
        // A deliberately bounded queue ends here unless repeat is enabled.
        setIsPlaying(false);
        return;
      }
    }
    const tr = queueRef.current[nextIdx];
    setCurrentIndex(nextIdx);
    if (tr) loadAndPlay(tr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadAndPlay, pickNextIndex]);

  useEffect(() => {
    if (!castConnected) {
      castPlayerStateRef.current = null;
      return;
    }
    const previous = castPlayerStateRef.current;
    const nextState = cast?.mediaState ?? null;
    if (previous === 'playing' && nextState === 'idle') handleFinish();
    castPlayerStateRef.current = nextState;
  }, [castConnected, cast?.mediaState, handleFinish]);

  const toggle = useCallback(() => {
    if (castConnected && currentTrackRef.current?.source.type === 'remote') {
      const shouldPlay = !isPlaying;
      void Promise.resolve(shouldPlay ? castPlay?.() : castPause?.()).catch(() => {});
      setIsPlaying(shouldPlay);
      return;
    }
    const player = playerRef.current;
    if (!player) {
      if (currentTrackRef.current) loadAndPlay(currentTrackRef.current);
      return;
    }
    try {
      if (isPlaying) player.pause();
      else player.play();
    } catch (e) {
      console.warn('[IslamicLib] toggle failed', e);
    }
  }, [isPlaying, loadAndPlay, castConnected, castPlay, castPause]);

  const seekTo = useCallback((seconds: number) => {
    try {
      if (castConnected && currentTrackRef.current?.source.type === 'remote') {
        void Promise.resolve(castSeek?.(seconds, isPlaying)).catch(() => {});
      }
      Promise.resolve((playerRef.current as any)?.seekTo?.(seconds)).catch(() => {});
      lastPositionWriteRef.current = seconds;
      writePosition(seconds);
    } catch {
      /* best effort */
    }
  }, [castConnected, castSeek, isPlaying, writePosition]);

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

  // Sleep timer — smoothly fades volume during the final 10s, then pauses.
  useEffect(() => {
    if (sleepTimerSec == null) return;
    if (sleepTimerSec <= 0) {
      try {
        if (castConnected && currentTrackRef.current?.source.type === 'remote') void Promise.resolve(castPause?.()).catch(() => {});
        playerRef.current?.pause();
        if (playerRef.current) playerRef.current.volume = volumeRef.current;
      } catch {
        /* best effort */
      }
      setIsPlaying(false);
      setSleepTimerSec(null);
      return;
    }
    if (sleepTimerSec <= 10) {
      try {
        if (castConnected && currentTrackRef.current?.source.type === 'remote') {
          void Promise.resolve(castSetVolume?.(Math.max(0, (sleepTimerSec / 10) * volumeRef.current))).catch(() => {});
        }
        if (playerRef.current) {
          playerRef.current.volume = Math.max(0, (sleepTimerSec / 10) * volumeRef.current);
        }
      } catch {
        /* best effort */
      }
    }
    const timer = setInterval(() => setSleepTimerSec((s) => (s == null ? null : s - 1)), 1000);
    return () => clearInterval(timer);
  }, [sleepTimerSec, castConnected, castPause, castSetVolume]);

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

  const setSpeedValue = useCallback((nextSpeed: number) => {
    const clamped = Math.min(2, Math.max(0.5, Number(nextSpeed) || 1));
    setSpeed(clamped);
    try {
      if (castConnected && currentTrackRef.current?.source.type === 'remote') void Promise.resolve(castSetSpeed?.(clamped)).catch(() => {});
      playerRef.current?.setPlaybackRate(clamped, 'high');
    } catch {
      /* best effort */
    }
  }, [castConnected, castSetSpeed]);

  const cycleSpeed = useCallback(() => {
    setSpeed((current) => {
      const steps = [0.5, 0.75, 1, 1.25, 1.5, 2];
      const idx = steps.indexOf(current);
      const next = steps[(idx + 1) % steps.length];
      try {
        if (castConnected && currentTrackRef.current?.source.type === 'remote') void Promise.resolve(castSetSpeed?.(next)).catch(() => {});
        playerRef.current?.setPlaybackRate(next, 'high');
      } catch {
        /* best effort */
      }
      return next;
    });
  }, [castConnected, castSetSpeed]);

  const setEqBand = useCallback((index: number, gain: number) => {
    setEq((current) => {
      const bands = [...current.bands];
      bands[index] = clampGain(gain);
      const next: EqSnapshot = {
        enabled: true,
        bands,
        preset: matchPreset(bands),
      };
      void saveEq(next);
      return next;
    });
  }, []);

  const applyEqPreset = useCallback((name: string) => {
    setEq((current) => {
      const found = EQ_PRESETS.find((p) => p.name === name);
      const next: EqSnapshot = {
        enabled: true,
        preset: name,
        bands: found ? [...found.bands] : [...current.bands],
      };
      void saveEq(next);
      return next;
    });
  }, []);

  const setEqEnabled = useCallback((enabled: boolean) => {
    setEq((current) => {
      const next: EqSnapshot = { ...current, enabled };
      void saveEq(next);
      return next;
    });
  }, []);

  const resetEq = useCallback(() => {
    const next: EqSnapshot = {
      enabled: true,
      preset: 'Flat',
      bands: [0, 0, 0, 0, 0],
    };
    setEq(next);
    void saveEq(next);
  }, []);

  const setVizMode = useCallback((mode: VisualizerMode) => {
    setVizModeState(mode);
    AsyncStorage.setItem(VIZ_KEY, mode).catch(() => {});
  }, []);

  const cycleVizMode = useCallback(() => {
    setVizModeState((current) => {
      const idx = VISUALIZER_MODES.indexOf(current);
      const next = VISUALIZER_MODES[(idx + 1) % VISUALIZER_MODES.length]!;
      AsyncStorage.setItem(VIZ_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.round(Math.max(0, Math.min(1, v)) * 100) / 100;
    const prev = volumeRef.current;
    if (clamped <= 0.5) {
      setEarWarningVisible(false);
    } else if (clamped > prev && prev <= 0.5 && !earDismissedRef.current) {
      setEarWarningVisible(true);
    }
    setVolumeState(clamped);
    try {
      if (castConnected && currentTrackRef.current?.source.type === 'remote') void Promise.resolve(castSetVolume?.(clamped)).catch(() => {});
      if (playerRef.current) playerRef.current.volume = clamped;
    } catch {
      /* best effort */
    }
  }, [castConnected, castSetVolume]);

  const dismissEarWarning = useCallback(() => {
    earDismissedRef.current = true;
    setEarWarningVisible(false);
  }, []);

  const lowerToSafeVolume = useCallback(() => {
    setEarWarningVisible(false);
    setVolumeState(0.45);
    try {
      if (castConnected && currentTrackRef.current?.source.type === 'remote') void Promise.resolve(castSetVolume?.(0.45)).catch(() => {});
      if (playerRef.current) playerRef.current.volume = 0.45;
    } catch {
      /* best effort */
    }
  }, [castConnected, castSetVolume]);

  const setSoundMode = useCallback((mode: SoundModeId) => {
    setSoundModeState(mode);
    AsyncStorage.setItem(SOUND_MODE_KEY, mode).catch(() => {});
    const presetMap: Record<SoundModeId, string> = {
      normal: 'Flat',
      vocals: 'Vocal',
      warm: 'Warm',
      clear: 'Treble',
      spacious: 'Acoustic',
      bass: 'Bass',
    };
    const presetName = presetMap[mode] ?? 'Flat';
    const found = EQ_PRESETS.find((p) => p.name === presetName);
    if (found) {
      const next: EqSnapshot = {
        enabled: mode !== 'normal',
        preset: found.name,
        bands: [...found.bands],
      };
      setEq(next);
      void saveEq(next);
    }
  }, []);

  const saveQueueSnapshot = useCallback((name?: string) => {
    if (queueRef.current.length === 0) return;
    const label = (name ?? '').trim() || `Queue · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    setQueueSnapshots((prev) => {
      const next = [
        { id: genUUID(), name: label, tracks: [...queueRef.current], createdAt: Date.now() },
        ...prev,
      ].slice(0, 12);
      AsyncStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const loadQueueSnapshot = useCallback(
    (id: string) => {
      const found = queueSnapshots.find((s) => s.id === id);
      if (!found || found.tracks.length === 0) return;
      playQueue(found.tracks, 0);
    },
    [queueSnapshots, playQueue],
  );

  const deleteQueueSnapshot = useCallback((id: string) => {
    setQueueSnapshots((prev) => {
      const next = prev.filter((s) => s.id !== id);
      AsyncStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const removeFromQueue = useCallback((index: number) => {
    setQueue((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const next = [...prev];
      next.splice(index, 1);
      return next;
    });
    setCurrentIndex((curr) => {
      if (index < curr) return curr - 1;
      if (index === curr) return Math.max(0, curr - 1);
      return curr;
    });
  }, []);

  const clearQueue = useCallback(() => {
    try {
      if (castConnected && currentTrackRef.current?.source.type === 'remote') void Promise.resolve(castStop?.()).catch(() => {});
      playerRef.current?.pause();
    } catch {}
    setIsPlaying(false);
    setQueue([]);
    setCurrentIndex(-1);
    lastPositionWriteRef.current = 0;
    writePosition(0);
  }, [writePosition, castConnected, castStop]);

  const addToQueue = useCallback((track: PlayerTrack) => {
    setQueue((prev) => {
      if (prev.some((t) => t.id === track.id)) return prev;
      return [...prev, track];
    });
  }, []);

  const pause = useCallback(() => {
    try {
      if (castConnected && currentTrackRef.current?.source.type === 'remote') void Promise.resolve(castPause?.()).catch(() => {});
      playerRef.current?.pause();
    } catch {
      /* best effort */
    }
  }, [castConnected, castPause]);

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
      durationSec,
      getPosition: getPlaybackSeconds,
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
      setSpeedValue,
      volume,
      setVolume,
      sleepTimerSec,
      cycleSleepTimer,
      pause,
      eq,
      setEqBand,
      applyEqPreset,
      setEqEnabled,
      resetEq,
      vizMode,
      setVizMode,
      cycleVizMode,
      soundMode,
      setSoundMode,
      queueSnapshots,
      saveQueueSnapshot,
      loadQueueSnapshot,
      deleteQueueSnapshot,
      removeFromQueue,
      clearQueue,
      addToQueue,
      earWarningVisible,
      dismissEarWarning,
      lowerToSafeVolume,
    }),
    [
      queue, currentIndex, currentTrack, isPlaying, durationSec,
      repeatMode, shuffle, expanded, playQueue, playTrack, toggle, next,
      previous, seekTo, toggleShuffle, cycleRepeat, reorderQueue, playAt,
      speed, cycleSpeed, setSpeedValue, volume, setVolume, sleepTimerSec,
      cycleSleepTimer, pause, eq, setEqBand, applyEqPreset, setEqEnabled,
      resetEq, vizMode, setVizMode, cycleVizMode, soundMode, setSoundMode,
      queueSnapshots, saveQueueSnapshot, loadQueueSnapshot, deleteQueueSnapshot,
      removeFromQueue, clearQueue, addToQueue, earWarningVisible,
      dismissEarWarning, lowerToSafeVolume,
    ],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}
