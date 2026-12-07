import { useEffect, useMemo, useRef } from "react";
import { isNativeDesktop, loopbackRemoteMediaUrl, nativeMediaUrl } from "../services/adapters";
import {
  closeAudioAnalysis,
  connectAudioAnalysis,
  connectStreamAnalysis,
  connectRemoteProbe,
  detachEqContext,
  isElementCapturedByEq,
  pauseRemoteProbe,
  setAudioEqualizer,
} from "../services/audioGraph";
import {
  absoluteUrl,
  apiTrackToTrack,
  ApiError,
  getAutoplay,
  getMediaUrl,
  notify,
  savePlayerState,
  startHistorySession,
  updateHistorySession,
} from "../services/api";
import { setLiveAudioElement } from "../lib/liveProgress";
import { usePlayer } from "../stores/player";
import type { Track } from "../types";

function currentTrack(): Track | undefined {
  const state = usePlayer.getState();
  return state.tracks.find((item) => item.id === state.currentId);
}

const FLAT_EQ: number[] = [0, 0, 0, 0, 0];

function applyPlaybackRate(audio: HTMLAudioElement, rawSpeed: number) {
  const clamped = Math.min(2, Math.max(0.25, Number(rawSpeed) || 1));
  const pitchPinned = audio as HTMLAudioElement & {
    preservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
    mozPreservesPitch?: boolean;
  };
  // At 0.5x–2x on the native hardware AudioRendererSink, pitch preservation
  // runs on full hardware buffers cleanly; below 0.5x (0.25x), WSOLA would
  // repeat 20ms grains 4x per window, so continuous resampling is cleaner.
  const preserve = clamped >= 0.5;
  pitchPinned.preservesPitch = preserve;
  pitchPinned.webkitPreservesPitch = preserve;
  pitchPinned.mozPreservesPitch = preserve;
  audio.defaultPlaybackRate = clamped;
  audio.playbackRate = clamped;
}

/**
 * Playback engine for the Tauri desktop build.
 */
export function NativeAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const listenersRef = useRef<{
    onTime: () => void;
    onProgress: () => void;
    onEnded: () => void;
    onError: () => void;
  } | null>(null);
  const sessionRef = useRef<{ sessionId: string; onlineId: string } | null>(null);
  const lastSyncPayload = useRef<string>("");
  const currentId = usePlayer((s) => s.currentId);
  const playing = usePlayer((s) => s.playing);
  const volume = usePlayer((s) => s.volume);
  const speed = usePlayer((s) => s.speed);
  const equalizer = usePlayer((s) => s.equalizer);
  const equalizerEnabled = usePlayer((s) => s.equalizerEnabled);
  const effectiveEqualizer = useMemo(
    () => (equalizerEnabled ? equalizer : FLAT_EQ),
    [equalizer, equalizerEnabled],
  );
  const eqHasGain = useMemo(
    () => equalizerEnabled && equalizer.some((b) => Math.abs(Number(b) || 0) > 0.01),
    [equalizer, equalizerEnabled],
  );
  // Chromium's MediaElementAudioSourceNode pulls 128-frame (2.67 ms) slices
  // per WebAudio render quantum, which starves WSOLA at non-1x rates. Only
  // route through MediaElementAudioSourceNode when EQ has non-zero gain at 1x;
  // at non-1x speeds (or flat EQ), keep the element on its native hardware
  // AudioRendererSink and tap captureStream() for the visualizer.
  const useEqNode = eqHasGain && Math.abs(speed - 1) < 0.001;

  const queue = usePlayer((s) => s.queue);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeatMode = usePlayer((s) => s.repeatMode);
  const signedInEmail = usePlayer((s) => s.signedInEmail);

  const setElapsed = (elapsed: number, force = false) => {
    const whole = Math.max(0, Math.floor(elapsed));
    const s = usePlayer.getState();
    if (!force && s.elapsed === whole) return;
    const id = s.currentId;
    usePlayer.setState({
      elapsed: whole,
      elapsedFloat: elapsed,
      ...(id && whole > 0 ? { positions: { ...s.positions, [id]: whole } } : {}),
    });
  };

  const publishBuffered = () => {
    try {
      const ranges = audioRef.current?.buffered;
      if (!ranges || ranges.length === 0) return;
      const end = ranges.end(ranges.length - 1);
      if (!Number.isFinite(end)) return;
      const nextBuf = Math.floor(end);
      if (Math.abs(nextBuf - usePlayer.getState().buffered) >= 1) {
        usePlayer.setState({ buffered: nextBuf });
      }
    } catch {
      /* buffered ranges unavailable (remote media) — ignore */
    }
  };
  const setPlaying = (playing: boolean) => usePlayer.setState({ playing });

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "auto";
    audio.crossOrigin = "anonymous";
    audio.volume = Math.max(0, Math.min(1, usePlayer.getState().volume / 100));
    applyPlaybackRate(audio, usePlayer.getState().speed);
    audioRef.current = audio;
    setLiveAudioElement(audio);

    const onTime = () => {
      const active = audioRef.current;
      if (!active) return;
      setElapsed(active.currentTime || 0);
      publishBuffered();
    };
    const onProgress = () => publishBuffered();
    const onEnded = () => {
      const active = audioRef.current;
      const state = usePlayer.getState();
      const track = currentTrack();
      const session = sessionRef.current;
      if (session && track?.onlineId === session.onlineId) {
        void updateHistorySession(
          session.sessionId,
          Math.min(Math.floor(active?.duration || state.elapsed), 7200),
          true,
        ).catch(() => undefined);
      }
      if (state.repeatMode === "one" && active) {
        active.currentTime = 0;
        setElapsed(0, true);
        void active.play();
        return;
      }
      const queued = state.queue.filter((id) => state.tracks.some((t) => t.id === id));
      const index = queued.indexOf(state.currentId);
      const atEnd = index >= queued.length - 1;
      if (atEnd && state.repeatMode === "off" && track?.onlineId && state.signedInEmail && isNativeDesktop) {
        void (async () => {
          try {
            const exclude = queued
              .map((id) => state.tracks.find((t) => t.id === id)?.onlineId)
              .filter((id): id is string => Boolean(id));
            const { items } = await getAutoplay(track.onlineId!, exclude);
            if (items.length) {
              const fresh = items.map(apiTrackToTrack);
              usePlayer.getState().addOnlineTracks(fresh);
              const freshIds = fresh.map((t) => t.id).filter((id) => !usePlayer.getState().queue.includes(id));
              if (freshIds.length) {
                usePlayer.setState((s) => ({ queue: [...s.queue, ...freshIds] }));
              }
            }
          } catch {
            /* autoplay is best-effort */
          }
          usePlayer.getState().next();
        })();
        return;
      }
      state.next();
    };
    const onError = () => {
      const active = audioRef.current;
      if (!active || !active.src) return;
      const code = active.error?.code;
      const reason =
        code === MediaError.MEDIA_ERR_DECODE
          ? "The player could not decode this file. It may use an unsupported codec."
          : code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED
            ? "This file type or codec is not supported by the player."
            : "The audio stream could not be read.";
      setPlaying(false);
      notify(`${reason}${code ? ` (media error ${code})` : ""}`);
    };

    listenersRef.current = { onTime, onProgress, onEnded, onError };
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("progress", onProgress);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    const onSeek = (event: Event) => {
      const active = audioRef.current;
      const value = (event as CustomEvent<number>).detail;
      if (!active || !Number.isFinite(value)) return;
      const dur = active.duration;
      const target = Number.isFinite(dur) && dur > 0 ? Math.min(Math.max(value, 0), dur) : Math.max(value, 0);
      try {
        active.currentTime = target;
      } catch {
        /* seek before metadata is applied by loadedmetadata */
      }
      setElapsed(target, true);
    };
    window.addEventListener("nasheed-seek", onSeek);

    return () => {
      const active = audioRef.current;
      if (active) {
        active.pause();
        active.removeAttribute("src");
        active.load();
        active.removeEventListener("timeupdate", onTime);
        active.removeEventListener("progress", onProgress);
        active.removeEventListener("ended", onEnded);
        active.removeEventListener("error", onError);
      }
      window.removeEventListener("nasheed-seek", onSeek);
      audioRef.current = null;
      setLiveAudioElement(null);
      void closeAudioAnalysis();
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = Math.max(0, Math.min(1, volume / 100));
  }, [volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    // If this element was previously bound to createMediaElementSource (when
    // EQ was active at 1x) and the user is now switching to a non-1x speed,
    // swap to a fresh untainted element so playback returns to Chromium's
    // native hardware AudioRendererSink instead of the 128-frame WebAudio pull.
    if (Math.abs(speed - 1) >= 0.001 && isElementCapturedByEq(audio) && audio.src) {
      const wasPlaying = !audio.paused && usePlayer.getState().playing;
      const src = audio.src;
      const trackId = audio.dataset.trackId ?? "";
      const pos = audio.currentTime || usePlayer.getState().elapsed || 0;
      const crossOrigin = audio.crossOrigin;
      const listeners = listenersRef.current;
      if (listeners) {
        audio.removeEventListener("timeupdate", listeners.onTime);
        audio.removeEventListener("progress", listeners.onProgress);
        audio.removeEventListener("ended", listeners.onEnded);
        audio.removeEventListener("error", listeners.onError);
      }
      audio.pause();
      audio.removeAttribute("src");
      void detachEqContext();

      const fresh = new Audio();
      fresh.preload = "auto";
      if (crossOrigin) fresh.crossOrigin = crossOrigin;
      fresh.volume = Math.max(0, Math.min(1, usePlayer.getState().volume / 100));
      applyPlaybackRate(fresh, speed);
      fresh.src = src;
      fresh.dataset.trackId = trackId;
      if (listeners) {
        fresh.addEventListener("timeupdate", listeners.onTime);
        fresh.addEventListener("progress", listeners.onProgress);
        fresh.addEventListener("ended", listeners.onEnded);
        fresh.addEventListener("error", listeners.onError);
      }
      audioRef.current = fresh;
      setLiveAudioElement(fresh);
      fresh.addEventListener(
        "loadedmetadata",
        () => {
          applyPlaybackRate(fresh, usePlayer.getState().speed);
          if (pos > 0) {
            try {
              fresh.currentTime = pos;
            } catch {
              /* ignore */
            }
          }
          if (wasPlaying) {
            void connectStreamAnalysis(fresh).then((activeAnalyser) => {
              if (activeAnalyser) window.dispatchEvent(new Event("nasheed-analyser-ready"));
              void fresh.play().catch(() => undefined);
            });
          }
        },
        { once: true },
      );
      fresh.load();
      return;
    }
    applyPlaybackRate(audio, speed);
  }, [speed]);

  useEffect(() => setAudioEqualizer(effectiveEqualizer), [effectiveEqualizer]);

  // Listening-history session for signed-in online playback.
  useEffect(() => {
    const state = usePlayer.getState();
    const track = state.tracks.find((item) => item.id === currentId);
    if (!track?.onlineId || !state.signedInEmail || !isNativeDesktop) {
      sessionRef.current = null;
      return;
    }
    const sessionId = crypto.randomUUID();
    sessionRef.current = { sessionId, onlineId: track.onlineId };
    void startHistorySession(track.onlineId, sessionId).catch(() => undefined);
    const patch = () => {
      const s = usePlayer.getState();
      if (s.currentId !== track.id) return;
      void updateHistorySession(sessionId, Math.min(Math.floor(s.elapsed), 7200)).catch(() => undefined);
    };
    const timer = window.setInterval(patch, 15000);
    return () => {
      window.clearInterval(timer);
      patch();
    };
  }, [currentId]);

  // Player-state sync (debounced) when the whole queue is catalog recordings.
  useEffect(() => {
    if (!signedInEmail || !isNativeDesktop) return;
    const state = usePlayer.getState();
    const queuedTracks = state.queue
      .map((id) => state.tracks.find((t) => t.id === id))
      .filter((t): t is Track => Boolean(t));
    if (queuedTracks.some((t) => !t.onlineId)) return;
    const trackIds = queuedTracks.map((t) => t.onlineId!);
    const current = queuedTracks.find((t) => t.id === state.currentId);
    const payload = {
      trackIds,
      currentIndex: current ? Math.max(0, trackIds.indexOf(current.onlineId!)) : 0,
      positionSeconds: Math.min(Math.floor(state.elapsed), 7200),
      volume: state.volume / 100,
      shuffle: state.shuffle,
      repeat: state.repeatMode,
    };
    const serialized = JSON.stringify(payload);
    if (serialized === lastSyncPayload.current) return;
    const timer = window.setTimeout(() => {
      lastSyncPayload.current = serialized;
      void savePlayerState(payload)
        .then(() => usePlayer.getState().setLastPlayerSyncAt(Date.now()))
        .catch(() => {
          lastSyncPayload.current = "";
        });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [queue, currentId, shuffle, repeatMode, signedInEmail]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!playing) {
      audio.pause();
      pauseRemoteProbe();
      return;
    }
    if (audio.dataset.trackId === currentId && audio.src) {
      applyPlaybackRate(audio, usePlayer.getState().speed);
      const start = () =>
        audio.play().catch((error) => {
          setPlaying(false);
          notify(
            `Could not start playback: ${error instanceof Error ? error.message : "media error"}`,
          );
        });
      const track = currentTrack();
      const remote = track?.source === "online" && !track.path;
      const proxiedRemote = remote && /127\.0\.0\.1|localhost/.test(audio.src);
      if (isNativeDesktop && (!remote || proxiedRemote) && (useEqNode || isElementCapturedByEq(audio))) {
        void connectAudioAnalysis(audio, effectiveEqualizer).then((activeAnalyser) => {
          if (activeAnalyser)
            window.dispatchEvent(new Event("nasheed-analyser-ready"));
          start();
        });
      } else if (track?.source === "online" && !/127\.0\.0\.1|localhost/.test(audio.src)) {
        void connectRemoteProbe(audio.src).then((probeAnalyser) => probeAnalyser ?? connectStreamAnalysis(audio)).then((activeAnalyser) => {
          if (activeAnalyser)
            window.dispatchEvent(new Event("nasheed-analyser-ready"));
          start();
        });
      } else {
        void connectStreamAnalysis(audio).then((activeAnalyser) => {
          if (activeAnalyser)
            window.dispatchEvent(new Event("nasheed-analyser-ready"));
          start();
        });
      }
    }
  }, [playing, currentId, useEqNode, effectiveEqualizer]);

  useEffect(() => {
    const audio = audioRef.current;
    const track = currentTrack();
    if (!audio) return;
    if (!track || (!track.path && !(isNativeDesktop && track.source === "online" && track.slug))) {
      audio.pause();
      pauseRemoteProbe();
      audio.removeAttribute("src");
      audio.dataset.trackId = "";
      return;
    }
    let cancelled = false;
    audio.pause();
    audio.dataset.trackId = "";
    const resolve = async (): Promise<{ src: string; remote: boolean; viaLoopbackProxy: boolean }> => {
      if (track.path) return { src: await nativeMediaUrl(track), remote: false, viaLoopbackProxy: false };
      const media = await getMediaUrl(track.slug!);
      const proxied = isNativeDesktop ? await loopbackRemoteMediaUrl(media.audioUrl) : null;
      if (proxied) return { src: proxied, remote: true, viaLoopbackProxy: true };
      return { src: media.audioUrl, remote: true, viaLoopbackProxy: false };
    };
    resolve()
      .then(({ src, remote, viaLoopbackProxy }) => {
        const active = audioRef.current;
        if (
          cancelled ||
          !active ||
          usePlayer.getState().currentId !== currentId
        )
          return;
        if (remote && !viaLoopbackProxy) {
          active.removeAttribute("crossorigin");
        } else {
          active.crossOrigin = "anonymous";
        }
        active.src = src;
        active.dataset.trackId = currentId;
        applyPlaybackRate(active, usePlayer.getState().speed);
        usePlayer.setState({ buffered: 0 });
        active.load();
        applyPlaybackRate(active, usePlayer.getState().speed);

        // Resume where the user left off — the store carries the position
        // (persisted across quits, or from the positions map on replay).
        const sNow = usePlayer.getState();
        const resumeTo = Math.floor(sNow.elapsed > 0 ? sNow.elapsed : (sNow.positions[currentId] ?? 0));
        const onMeta = () => {
          applyPlaybackRate(active, usePlayer.getState().speed);
          if (resumeTo > 1) {
            const duration = active.duration;
            const target = Number.isFinite(duration) && duration > 0 ? Math.min(resumeTo, Math.max(0, duration - 1)) : resumeTo;
            try {
              active.currentTime = target;
              usePlayer.setState({ elapsed: target, elapsedFloat: target });
            } catch {
              /* seek before metadata is best-effort */
            }
          }
          active.removeEventListener("loadedmetadata", onMeta);
        };
        active.addEventListener("loadedmetadata", onMeta);

        if (usePlayer.getState().playing) {
          const start = () => {
            applyPlaybackRate(active, usePlayer.getState().speed);
            active.play().catch((error) => {
              setPlaying(false);
              notify(
                `Could not play “${track.title}”: ${error instanceof Error ? error.message : "media error"}`,
              );
            });
          };
          const s = usePlayer.getState();
          const wantEq = s.equalizerEnabled && s.equalizer.some((b) => Math.abs(Number(b) || 0) > 0.01) && Math.abs((s.speed || 1) - 1) < 0.001;
          if ((!remote || viaLoopbackProxy) && (wantEq || isElementCapturedByEq(active))) {
            void connectAudioAnalysis(
              active,
              s.equalizerEnabled ? s.equalizer : FLAT_EQ,
            ).then(start);
          } else if (remote && !viaLoopbackProxy) {
            void connectRemoteProbe(src).then((probeAnalyser) => probeAnalyser ?? connectStreamAnalysis(active)).then((activeAnalyser) => {
              if (activeAnalyser)
                window.dispatchEvent(new Event("nasheed-analyser-ready"));
              start();
            });
          } else {
            void connectStreamAnalysis(active).then((activeAnalyser) => {
              if (activeAnalyser)
                window.dispatchEvent(new Event("nasheed-analyser-ready"));
              start();
            });
          }
        }
      })
      .catch((error) => {
        if (cancelled) return;
        setPlaying(false);
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          notify("Sign in with your IslamicLib account to listen to online recordings.");
          usePlayer.getState().setPage("account");
        } else {
          notify(
            `Could not open the audio stream: ${error instanceof Error ? error.message : "unknown error"}`,
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [currentId]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    const track = currentTrack();
    session.playbackState = playing ? "playing" : "paused";
    if (track) {
      try {
        const artwork = absoluteUrl(track.artworkUrl ?? null);
        session.metadata = new MediaMetadata({
          title: track.title,
          artist: track.reciter,
          album: track.album,
          ...(artwork ? { artwork: [{ src: artwork, sizes: "512x512", type: "image/png" }] } : {}),
        });
        session.setPositionState?.({
          duration: track.duration || 0,
          position: Math.min(usePlayer.getState().elapsed, track.duration || 0),
          playbackRate: usePlayer.getState().speed || 1,
        });
      } catch {
        /* Metadata is optional on older WebView2 builds. */
      }
    } else session.metadata = null;
    const seekBy = (delta: number) => {
      const st = usePlayer.getState();
      const target = Math.max(0, (st.elapsedFloat ?? st.elapsed) + delta);
      window.dispatchEvent(new CustomEvent("nasheed-seek", { detail: target }));
    };
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      [
        "play",
        () => {
          if (!usePlayer.getState().playing) usePlayer.getState().toggle();
        },
      ],
      [
        "pause",
        () => {
          if (usePlayer.getState().playing) usePlayer.getState().toggle();
        },
      ],
      [
        "stop",
        () => {
          if (usePlayer.getState().playing) usePlayer.getState().toggle();
        },
      ],
      ["nexttrack", () => usePlayer.getState().next()],
      ["previoustrack", () => usePlayer.getState().previous()],
      ["seekbackward", (d) => seekBy(-(d.seekOffset ?? 15))],
      ["seekforward", (d) => seekBy(d.seekOffset ?? 15)],
      [
        "seekto",
        (detail) => {
          if (detail.seekTime !== undefined)
            window.dispatchEvent(
              new CustomEvent("nasheed-seek", { detail: detail.seekTime }),
            );
        },
      ],
    ];
    handlers.forEach(([action, handler]) => {
      try {
        session.setActionHandler(action, handler);
      } catch {
        /* Unsupported action. */
      }
    });
    return () =>
      handlers.forEach(([action]) => {
        try {
          session.setActionHandler(action, null);
        } catch {
          /* no-op */
        }
      });
  }, [currentId, playing, speed]);

  return null;
}
