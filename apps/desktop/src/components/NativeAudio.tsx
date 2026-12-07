import { useEffect, useMemo, useRef } from "react";
import { isNativeDesktop, loopbackRemoteMediaUrl, nativeMediaUrl } from "../services/adapters";
import {
  closeAudioAnalysis,
  connectAudioAnalysis,
  connectStreamAnalysis,
  connectRemoteProbe,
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
import { usePlayer } from "../stores/player";
import type { Track } from "../types";

function currentTrack(): Track | undefined {
  const state = usePlayer.getState();
  return state.tracks.find((item) => item.id === state.currentId);
}

/**
 * Playback engine for the Tauri desktop build.
 *
 * - Local files and downloaded recordings play through the token-protected
 *   loopback media server (WebAudio analyser + equalizer attached).
 * - Online catalog recordings resolve a short-lived signed audio URL from
 *   the website (sign-in required, exactly like the website player) and, on
 *   the native build, stream through the loopback media server's remote
 *   proxy: the WebView gets a CORS-clean, range-capable source so the
 *   analyser, equalizer and visualizer work for online audio too.
 * - When a queue of online recordings ends, the website's autoplay continues
 *   with similar recordings. Listening sessions and player state sync to the
 *   signed-in account.
 * The browser preview remains UI-only (the store tick simulates progress).
 */
export function NativeAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const sessionRef = useRef<{ sessionId: string; onlineId: string } | null>(null);
  const lastSyncPayload = useRef<string>("");
  const currentId = usePlayer((s) => s.currentId);
  const playing = usePlayer((s) => s.playing);
  const volume = usePlayer((s) => s.volume);
  const speed = usePlayer((s) => s.speed);
  const equalizer = usePlayer((s) => s.equalizer);
  const equalizerEnabled = usePlayer((s) => s.equalizerEnabled);
  const effectiveEqualizer = useMemo(
    () => (equalizerEnabled ? equalizer : [0, 0, 0, 0, 0]),
    [equalizer, equalizerEnabled],
  );
  const queue = usePlayer((s) => s.queue);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeatMode = usePlayer((s) => s.repeatMode);
  const signedInEmail = usePlayer((s) => s.signedInEmail);
  const setElapsed = (elapsed: number) => usePlayer.setState({ elapsed: Math.floor(elapsed), elapsedFloat: elapsed });
  const publishBuffered = () => {
    try {
      const ranges = audioRef.current?.buffered;
      if (!ranges || ranges.length === 0) return;
      const end = ranges.end(ranges.length - 1);
      if (Number.isFinite(end)) usePlayer.setState({ buffered: Math.floor(end) });
    } catch {
      /* buffered ranges unavailable (remote media) — ignore */
    }
  };
  const setPlaying = (playing: boolean) => usePlayer.setState({ playing });

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "auto";
    audio.crossOrigin = "anonymous";
    // Keep recitation/voice natural at non-1x rates. WebView2 defaults to
    // preserving pitch, but pin it explicitly (old WebKit only honours the
    // prefixed flag) before any src is attached, so the SOLA time-stretcher
    // is engaged from the first frame of every track — no 1x blip, no grainy
    // slow motion. defaultPlaybackRate keeps the rate sticky across loads;
    // playbackRate applies it live.
    const pitchPinned = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
      mozPreservesPitch?: boolean;
    };
    pitchPinned.preservesPitch = true;
    pitchPinned.webkitPreservesPitch = true;
    pitchPinned.mozPreservesPitch = true;
    audio.defaultPlaybackRate = 1;
    audioRef.current = audio;
    const onTime = () => {
      setElapsed(audio.currentTime || 0);
      publishBuffered();
    };
    const onProgress = () => publishBuffered();
    const onEnded = () => {
      const state = usePlayer.getState();
      const track = currentTrack();
      const session = sessionRef.current;
      if (session && track?.onlineId === session.onlineId) {
        void updateHistorySession(session.sessionId, Math.min(Math.floor(audio.duration || state.elapsed), 7200), true).catch(() => undefined);
      }
      if (state.repeatMode === "one") {
        audio.currentTime = 0;
        void audio.play();
        return;
      }
      // Autoplay: continue with similar online recordings when an online
      // queue runs out (mirrors the website player's behaviour).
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
      if (!audio.src) return;
      const code = audio.error?.code;
      const reason =
        code === MediaError.MEDIA_ERR_DECODE
          ? "The player could not decode this file. It may use an unsupported codec."
          : code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED
            ? "This file type or codec is not supported by the player."
            : "The audio stream could not be read.";
      setPlaying(false);
      notify(`${reason}${code ? ` (media error ${code})` : ""}`);
    };
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("progress", onProgress);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    const onSeek = (event: Event) => {
      const value = (event as CustomEvent<number>).detail;
      if (Number.isFinite(value) && audio.duration) {
        audio.currentTime = Math.min(Math.max(value, 0), audio.duration);
        setElapsed(audio.currentTime);
      }
    };
    window.addEventListener("nasheed-seek", onSeek);
    return () => {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("progress", onProgress);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
      window.removeEventListener("nasheed-seek", onSeek);
      audioRef.current = null;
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
    // Pin pitch preservation on every rate change too (the media pipeline
    // can re-settle its internal mode when the rate flips).
    const pitchPinned = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
      mozPreservesPitch?: boolean;
    };
    pitchPinned.preservesPitch = true;
    pitchPinned.webkitPreservesPitch = true;
    pitchPinned.mozPreservesPitch = true;
    const clamped = Math.min(2, Math.max(0.25, speed));
    audio.defaultPlaybackRate = clamped;
    audio.playbackRate = clamped;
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
      if (isNativeDesktop && (!remote || proxiedRemote)) {
        void connectAudioAnalysis(audio, effectiveEqualizer).then((activeAnalyser) => {
          if (activeAnalyser)
            window.dispatchEvent(new Event("nasheed-analyser-ready"));
          start();
        });
      } else if (track?.source === "online" && !/127\.0\.0\.1|localhost/.test(audio.src)) {
        // Signed remote stream played straight from storage (loopback proxy
        // unavailable): reuse the CORS probe (falls back to the tap).
        void connectRemoteProbe(audio.src).then((probeAnalyser) => probeAnalyser ?? connectStreamAnalysis(audio)).then((activeAnalyser) => {
          if (activeAnalyser)
            window.dispatchEvent(new Event("nasheed-analyser-ready"));
          start();
        });
      } else {
        // Browser preview / generic remote media: tap the element's output.
        void connectStreamAnalysis(audio).then((activeAnalyser) => {
          if (activeAnalyser)
            window.dispatchEvent(new Event("nasheed-analyser-ready"));
          start();
        });
      }
    }
  }, [playing, currentId, effectiveEqualizer]);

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
      // Native desktop: stream the signed URL through the loopback media
      // server so the WebView gets a CORS-clean, range-capable source and
      // the analyser/EQ work for online audio too.
      const proxied = isNativeDesktop ? await loopbackRemoteMediaUrl(media.audioUrl) : null;
      if (proxied) return { src: proxied, remote: true, viaLoopbackProxy: true };
      return { src: media.audioUrl, remote: true, viaLoopbackProxy: false };
    };
    resolve()
      .then(({ src, remote, viaLoopbackProxy }) => {
        if (
          cancelled ||
          audioRef.current !== audio ||
          usePlayer.getState().currentId !== currentId
        )
          return;
        if (remote && !viaLoopbackProxy) {
          // Remote media played straight from signed storage must not carry
          // crossOrigin=anonymous: the URL may not send CORS headers, and the
          // element itself can play cross-origin media without them. The
          // WebAudio analyser (which would need CORS) stays detached. The
          // loopback proxy above is CORS-clean, so it keeps the attribute.
          audio.removeAttribute("crossorigin");
        } else {
          audio.crossOrigin = "anonymous";
        }
        audio.src = src;
        audio.dataset.trackId = currentId;
        usePlayer.setState({ buffered: 0 });
        audio.load();
        if (usePlayer.getState().playing) {
          const start = () =>
            audio.play().catch((error) => {
              setPlaying(false);
              notify(
                `Could not play “${track.title}”: ${error instanceof Error ? error.message : "media error"}`,
              );
            });
          if (!remote || viaLoopbackProxy) {
            void connectAudioAnalysis(
              audio,
              usePlayer.getState().equalizerEnabled ? usePlayer.getState().equalizer : [0, 0, 0, 0, 0],
            ).then(start);
          } else {
            void connectRemoteProbe(src).then((probeAnalyser) => probeAnalyser ?? connectStreamAnalysis(audio)).then((activeAnalyser) => {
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
    if (!isNativeDesktop || !("mediaSession" in navigator)) return;
    const session = navigator.mediaSession;
    const track = currentTrack();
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
          playbackRate: usePlayer.getState().speed,
        });
      } catch {
        /* Metadata is optional on older WebView2 builds. */
      }
    } else session.metadata = null;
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
      ["nexttrack", () => usePlayer.getState().next()],
      ["previoustrack", () => usePlayer.getState().previous()],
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
  }, [currentId]);

  return null;
}
