import { useEffect, useMemo, useRef } from "react";
import { isNativeDesktop, loopbackRemoteMediaUrl, nativeMediaUrl } from "../services/adapters";
import {
  closeAudioAnalysis,
  connectAudioAnalysis,
  connectStreamAnalysis,
  connectRemoteProbe,
  pauseRemoteProbe,
  setAudioEqualizer,
  setAudioEffects,
  configurePitchCorrection,
  isPitchCorrectionActive,
  isElementCapturedByEq,
  setAudioSpeedSmoothing,
  setMasterGraphGain,
} from "../services/audioGraph";
import {
  absoluteUrl,
  ApiError,
  getMediaUrl,
  notify,
  savePlayerState,
  startHistorySession,
  updateHistorySession,
} from "../services/api";
import { effectsActive } from "../lib/audioEffects";
import { setLiveAudioElement } from "../lib/liveProgress";
import { usePlayer } from "../stores/player";
import type { Track } from "../types";

function currentTrack(): Track | undefined {
  const state = usePlayer.getState();
  return state.tracks.find((item) => item.id === state.currentId);
}

function peekNextTrack(): Track | undefined {
  const state = usePlayer.getState();
  if (state.repeatMode === "one") return currentTrack();
  const q = state.queue.filter((id) => state.tracks.some((t) => t.id === id));
  if (q.length <= 1) return undefined;
  const i = q.indexOf(state.currentId);
  if (i >= q.length - 1 && state.repeatMode === "off") return undefined;
  const nextIdx = (i + 1 + q.length) % q.length;
  const nextId = q[nextIdx];
  return state.tracks.find((t) => t.id === nextId);
}

const FLAT_EQ: number[] = [0, 0, 0, 0, 0];

function applyPlaybackRate(audio: HTMLAudioElement, rawSpeed: number) {
  const clamped = Math.min(2, Math.max(0.25, Number(rawSpeed) || 1));
  const pitchPinned = audio as HTMLAudioElement & {
    preservesPitch?: boolean;
    webkitPreservesPitch?: boolean;
    mozPreservesPitch?: boolean;
  };
  const preserve = clamped >= 0.5 && !isPitchCorrectionActive(audio);
  pitchPinned.preservesPitch = preserve;
  pitchPinned.webkitPreservesPitch = preserve;
  pitchPinned.mozPreservesPitch = preserve;
  audio.defaultPlaybackRate = clamped;
  audio.playbackRate = clamped;
  setAudioSpeedSmoothing(clamped);
  void configurePitchCorrection(audio, clamped);
}

async function resolveTrackSource(
  track: Track,
): Promise<{ src: string; remote: boolean; viaLoopbackProxy: boolean }> {
  if (track.path) {
    return { src: await nativeMediaUrl(track), remote: false, viaLoopbackProxy: false };
  }
  const media = await getMediaUrl(track.slug!);
  const proxied = isNativeDesktop ? await loopbackRemoteMediaUrl(media.audioUrl) : null;
  if (proxied) {
    return { src: proxied, remote: true, viaLoopbackProxy: true };
  }
  return { src: media.audioUrl, remote: true, viaLoopbackProxy: false };
}

/**
 * Playback engine for the Tauri desktop build.
 */
export function NativeAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Secondary deck used for overlapping audio crossfade into the next track
  const xfadeAudioRef = useRef<HTMLAudioElement | null>(null);
  const xfadeStateRef = useRef<{
    nextTrackId: string;
    started: boolean;
    handOffTime: number;
  } | null>(null);

  // Only restore persisted `elapsed` once on initial app launch for the single
  // active track in the bottom player. Every subsequent track selection or skip
  // starts at 0:00.
  const initialLaunchRestoredRef = useRef(false);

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
  const audioEffects = usePlayer((s) => s.audioEffects);
  const equalizer = usePlayer((s) => s.equalizer);
  const equalizerEnabled = usePlayer((s) => s.equalizerEnabled);
  const effectiveEqualizer = useMemo(
    () => (equalizerEnabled ? equalizer : FLAT_EQ),
    [equalizer, equalizerEnabled],
  );

  const queue = usePlayer((s) => s.queue);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeatMode = usePlayer((s) => s.repeatMode);
  const signedInEmail = usePlayer((s) => s.signedInEmail);

  const stopCrossfadeDeck = () => {
    xfadeStateRef.current = null;
    const xfade = xfadeAudioRef.current;
    if (xfade) {
      try {
        xfade.pause();
        xfade.removeAttribute("src");
        xfade.load();
      } catch {
        /* ignore */
      }
    }
    const active = audioRef.current;
    if (active) active.volume = Math.max(0, Math.min(1, usePlayer.getState().volume / 100));
    setMasterGraphGain(1, 0.04);
  };

  const setElapsed = (elapsed: number, isSeek = false) => {
    usePlayer.getState().recordPlaybackProgress(elapsed, isSeek);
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
  const updateProcessing = (audio: HTMLAudioElement) => {
    if (audioRef.current === audio && audio.dataset.trackId === usePlayer.getState().currentId)
      usePlayer.setState({ audioProcessing: isElementCapturedByEq(audio) ? "active" : "unavailable" });
  };

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "auto";
    audio.crossOrigin = "anonymous";
    audio.volume = Math.max(0, Math.min(1, usePlayer.getState().volume / 100));
    applyPlaybackRate(audio, usePlayer.getState().speed);
    audioRef.current = audio;
    setLiveAudioElement(audio);

    const xfade = new Audio();
    xfade.preload = "auto";
    xfade.crossOrigin = "anonymous";
    xfade.volume = 0;
    xfadeAudioRef.current = xfade;

    const onTime = () => {
      const active = audioRef.current;
      if (!active) return;
      const curTime = active.currentTime || 0;
      setElapsed(curTime, false);
      publishBuffered();

      // Real Crossfade engine
      const st = usePlayer.getState();
      const cf = st.crossfade;
      const dur = active.duration;
      const baseVol = Math.max(0, Math.min(1, st.volume / 100));

      if (
        st.playing &&
        cf.enabled &&
        !effectsActive(st.audioEffects) && st.speed >= 0.99 &&
        cf.seconds >= 1 &&
        Number.isFinite(dur) &&
        dur > cf.seconds + 3
      ) {
        const remaining = dur - curTime;
        if (remaining > 0 && remaining <= cf.seconds) {
          // Equal-power crossfade curve (0 -> 1 as track finishes)
          const progress = Math.max(0, Math.min(1, 1 - remaining / cf.seconds));
          const outGain = Math.cos(progress * Math.PI * 0.5);
          const inGain = Math.sin(progress * Math.PI * 0.5);

          active.volume = Math.max(0, Math.min(1, baseVol * outGain));
          setMasterGraphGain(outGain, 0.05);

          const nextTrack = peekNextTrack();
          const xf = xfadeAudioRef.current;
          if (
            nextTrack &&
            nextTrack.id !== st.currentId &&
            xf &&
            (!xfadeStateRef.current || xfadeStateRef.current.nextTrackId !== nextTrack.id)
          ) {
            xfadeStateRef.current = {
              nextTrackId: nextTrack.id,
              started: false,
              handOffTime: 0,
            };
            void resolveTrackSource(nextTrack)
              .then(({ src, remote, viaLoopbackProxy }) => {
                if (xfadeStateRef.current?.nextTrackId !== nextTrack.id) return;
                if (remote && !viaLoopbackProxy) xf.removeAttribute("crossorigin");
                else xf.crossOrigin = "anonymous";
                xf.src = src;
                applyPlaybackRate(xf, usePlayer.getState().speed);
                xf.volume = Math.max(0, Math.min(1, baseVol * inGain));
                xf.currentTime = 0;
                void xf.play().then(() => {
                  if (xfadeStateRef.current?.nextTrackId === nextTrack.id) {
                    xfadeStateRef.current.started = true;
                  }
                }).catch(() => undefined);
              })
              .catch(() => undefined);
          } else if (xf && xfadeStateRef.current?.started) {
            xf.volume = Math.max(0, Math.min(1, baseVol * inGain));
            xfadeStateRef.current.handOffTime = xf.currentTime || 0;
          }
          return;
        }
      }

      // Outside crossfade window: ensure normal volume & master gain
      if (Math.abs(active.volume - baseVol) > 0.01) {
        active.volume = baseVol;
      }
      setMasterGraphGain(1, 0.05);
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
      stopCrossfadeDeck();
      if (state.repeatMode === "one" && active) {
        active.currentTime = 0;
        setElapsed(0, true);
        void active.play();
        return;
      }
      state.next();
      const after = usePlayer.getState();
      // A one-item queue with repeat-all stays on the same track, so no
      // currentId change will restart the media element for us.
      if (active && after.playing && after.currentId === state.currentId) {
        active.currentTime = 0;
        setElapsed(0, true);
        void active.play().catch(() => setPlaying(false));
      }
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
      stopCrossfadeDeck();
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
      stopCrossfadeDeck();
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
      xfadeAudioRef.current = null;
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
    applyPlaybackRate(audio, speed);
    if (xfadeAudioRef.current) {
      applyPlaybackRate(xfadeAudioRef.current, speed);
    }
    if (speed < 0.99) stopCrossfadeDeck();
  }, [speed]);

  useEffect(() => setAudioEqualizer(effectiveEqualizer), [effectiveEqualizer]);
  useEffect(() => {
    setAudioEffects(audioEffects);
    if (effectsActive(audioEffects)) stopCrossfadeDeck();
  }, [audioEffects]);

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
      if (s.currentId !== track.id || !s.playing) return;
      void updateHistorySession(sessionId, Math.min(Math.floor(s.elapsed), 7200)).catch(() => undefined);
    };
    const timer = window.setInterval(patch, 15000);
    return () => {
      window.clearInterval(timer);
      patch();
    };
  }, [currentId]);

  // Persist the last position on pause, then avoid periodic writes until playback resumes.
  useEffect(() => {
    if (playing) return;
    const state = usePlayer.getState();
    const track = state.tracks.find((item) => item.id === currentId);
    const session = sessionRef.current;
    if (!session || !track?.onlineId || session.onlineId !== track.onlineId) return;
    void updateHistorySession(session.sessionId, Math.min(Math.floor(state.elapsed), 7200)).catch(() => undefined);
  }, [currentId, playing]);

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
      stopCrossfadeDeck();
      return;
    }
    if (audio.dataset.trackId === currentId && audio.src) {
      applyPlaybackRate(audio, usePlayer.getState().speed);
      const start = () => {
        const state = usePlayer.getState();
        if (!state.playing || state.currentId !== currentId || audio.dataset.trackId !== currentId) return;
        void audio.play().catch((error) => {
          if (!usePlayer.getState().playing || usePlayer.getState().currentId !== currentId) return;
          setPlaying(false);
          notify(`Could not start playback: ${error instanceof Error ? error.message : "media error"}`);
        });
      };
      const track = currentTrack();
      const remote = track?.source === "online" && !track.path;
      const proxiedRemote = remote && /127\.0\.0\.1|localhost/.test(audio.src);
      if (isNativeDesktop && (!remote || proxiedRemote)) {
        void connectAudioAnalysis(audio, effectiveEqualizer).then((activeAnalyser) => {
          if (activeAnalyser)
            window.dispatchEvent(new Event("nasheed-analyser-ready"));
          updateProcessing(audio);
          start();
        });
      } else if (remote && !/127\.0\.0\.1|localhost/.test(audio.src)) {
        void connectRemoteProbe(audio.src)
          .then((probeAnalyser) => probeAnalyser ?? connectStreamAnalysis(audio))
          .then((activeAnalyser) => {
            if (activeAnalyser)
              window.dispatchEvent(new Event("nasheed-analyser-ready"));
            updateProcessing(audio);
            start();
          });
      } else {
        void connectAudioAnalysis(audio, effectiveEqualizer)
          .then((a) => a ?? connectStreamAnalysis(audio))
          .then((activeAnalyser) => {
            if (activeAnalyser)
              window.dispatchEvent(new Event("nasheed-analyser-ready"));
            updateProcessing(audio);
            start();
          });
      }
    }
  }, [playing, currentId, effectiveEqualizer]);

  useEffect(() => {
    const audio = audioRef.current;
    const track = currentTrack();
    if (!audio) return;
    usePlayer.setState({ audioProcessing: "idle" });
    stopCrossfadeDeck();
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

    // Only restore saved elapsed position on the very first hydration after app launch
    // (when the app starts paused with the last active track in the bottom mini-player).
    // Any subsequent track selection or skip starts at 0:00.
    const isInitialHydration = !initialLaunchRestoredRef.current;
    initialLaunchRestoredRef.current = true;
    const sAtStart = usePlayer.getState();
    const initialResumeSeconds =
      isInitialHydration && !sAtStart.playing && sAtStart.elapsed > 0
        ? Math.floor(sAtStart.elapsed)
        : 0;

    resolveTrackSource(track)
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
        active.volume = Math.max(0, Math.min(1, usePlayer.getState().volume / 100));
        applyPlaybackRate(active, usePlayer.getState().speed);
        usePlayer.setState({ buffered: 0 });
        active.load();
        applyPlaybackRate(active, usePlayer.getState().speed);

        const onMeta = () => {
          applyPlaybackRate(active, usePlayer.getState().speed);
          if (initialResumeSeconds > 0) {
            const duration = active.duration;
            const target =
              Number.isFinite(duration) && duration > 0
                ? Math.min(initialResumeSeconds, Math.max(0, duration - 1))
                : initialResumeSeconds;
            try {
              active.currentTime = target;
              usePlayer.setState({ elapsed: target, elapsedFloat: target });
            } catch {
              /* seek before metadata is best-effort */
            }
          } else {
            try {
              active.currentTime = 0;
              usePlayer.setState({ elapsed: 0, elapsedFloat: 0 });
            } catch {
              /* ignore */
            }
          }
          active.removeEventListener("loadedmetadata", onMeta);
        };
        active.addEventListener("loadedmetadata", onMeta);

        if (usePlayer.getState().playing) {
          const cf = usePlayer.getState().crossfade;
          if (cf.enabled && cf.seconds > 0 && !effectsActive(usePlayer.getState().audioEffects) && usePlayer.getState().speed >= 0.99) {
            setMasterGraphGain(0.18, 0);
            window.setTimeout(() => setMasterGraphGain(1, Math.min(1.2, cf.seconds * 0.35)), 30);
          } else {
            setMasterGraphGain(1, 0);
          }
          const start = () => {
            const latest = usePlayer.getState();
            if (cancelled || !latest.playing || latest.currentId !== currentId || active.dataset.trackId !== currentId) return;
            applyPlaybackRate(active, latest.speed);
            active.play().catch((error) => {
              if (cancelled || !usePlayer.getState().playing || usePlayer.getState().currentId !== currentId) return;
              setPlaying(false);
              notify(
                `Could not play “${track.title}”: ${error instanceof Error ? error.message : "media error"}`,
              );
            });
          };
          const s = usePlayer.getState();
          if (!remote || viaLoopbackProxy) {
            void connectAudioAnalysis(
              active,
              s.equalizerEnabled ? s.equalizer : FLAT_EQ,
            )
              .then((a) => a ?? connectStreamAnalysis(active))
              .then((activeAnalyser) => {
                if (activeAnalyser)
                  window.dispatchEvent(new Event("nasheed-analyser-ready"));
                updateProcessing(active);
                start();
              });
          } else {
            void connectRemoteProbe(src)
              .then((probeAnalyser) => probeAnalyser ?? connectStreamAnalysis(active))
              .then((activeAnalyser) => {
                if (activeAnalyser)
                  window.dispatchEvent(new Event("nasheed-analyser-ready"));
                updateProcessing(active);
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
