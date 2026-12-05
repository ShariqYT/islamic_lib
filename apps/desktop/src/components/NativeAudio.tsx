import { useEffect, useRef } from "react";
import { isNativeDesktop, nativeMediaUrl } from "../services/adapters";
import {
  closeAudioAnalysis,
  connectAudioAnalysis,
  setAudioEqualizer,
} from "../services/audioGraph";
import { tracks } from "../data/tracks";
import { usePlayer } from "../stores/player";

function notify(message: string) {
  window.dispatchEvent(new CustomEvent("nasheed-toast", { detail: message }));
}

/** Real local-file playback for the Tauri desktop build; browser preview remains UI-only. */
export function NativeAudio() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentId = usePlayer((s) => s.currentId);
  const playing = usePlayer((s) => s.playing);
  const volume = usePlayer((s) => s.volume);
  const speed = usePlayer((s) => s.speed);
  const equalizer = usePlayer((s) => s.equalizer);
  const setElapsed = (elapsed: number) => usePlayer.setState({ elapsed });
  const setPlaying = (playing: boolean) => usePlayer.setState({ playing });

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "auto";
    audio.crossOrigin = "anonymous";
    audioRef.current = audio;
    const onTime = () => setElapsed(Math.floor(audio.currentTime || 0));
    const onEnded = () => {
      if (usePlayer.getState().repeatMode === "one") {
        audio.currentTime = 0;
        void audio.play();
      } else usePlayer.getState().next();
    };
    const onError = () => {
      if (!audio.src) return;
      const code = audio.error?.code;
      const reason =
        code === MediaError.MEDIA_ERR_DECODE
          ? "WebView2 could not decode this file. It may use an unsupported codec."
          : code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED
            ? "WebView2 does not support this file type or codec."
            : "The local audio stream could not be read.";
      setPlaying(false);
      notify(`${reason}${code ? ` (media error ${code})` : ""}`);
    };
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);
    const onSeek = (event: Event) => {
      const value = (event as CustomEvent<number>).detail;
      if (Number.isFinite(value) && audio.duration) {
        audio.currentTime = Math.min(Math.max(value, 0), audio.duration);
        setElapsed(Math.floor(audio.currentTime));
      }
    };
    window.addEventListener("nasheed-seek", onSeek);
    return () => {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audio.removeEventListener("timeupdate", onTime);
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
    if (audioRef.current) audioRef.current.playbackRate = speed;
  }, [speed]);
  useEffect(() => setAudioEqualizer(equalizer), [equalizer]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!playing) {
      audio.pause();
      return;
    }
    if (audio.dataset.trackId === currentId && audio.src) {
      const start = () =>
        audio.play().catch((error) => {
          setPlaying(false);
          notify(
            `Could not start local playback: ${error instanceof Error ? error.message : "media error"}`,
          );
        });
      if (isNativeDesktop) {
        void connectAudioAnalysis(audio, equalizer).then((activeAnalyser) => {
          if (activeAnalyser)
            window.dispatchEvent(new Event("nasheed-analyser-ready"));
          start();
        });
      } else start();
    }
  }, [playing, currentId, equalizer]);

  useEffect(() => {
    const audio = audioRef.current;
    const track = tracks.find((item) => item.id === currentId);
    if (!audio) return;
    if (!track?.path) {
      audio.pause();
      audio.removeAttribute("src");
      audio.dataset.trackId = "";
      return;
    }
    let cancelled = false;
    audio.pause();
    audio.dataset.trackId = "";
    nativeMediaUrl(track)
      .then((url) => {
        if (
          cancelled ||
          audioRef.current !== audio ||
          usePlayer.getState().currentId !== currentId
        )
          return;
        audio.src = url;
        audio.dataset.trackId = currentId;
        audio.load();
        if (usePlayer.getState().playing) {
          void connectAudioAnalysis(audio, usePlayer.getState().equalizer).then(
            () =>
              audio.play().catch((error) => {
                setPlaying(false);
                notify(
                  `Could not play “${track.title}”: ${error instanceof Error ? error.message : "media error"}`,
                );
              }),
          );
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setPlaying(false);
          notify(
            `Could not open the local audio stream: ${error instanceof Error ? error.message : "unknown error"}`,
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
    const track = tracks.find((item) => item.id === currentId);
    if (track) {
      try {
        session.metadata = new MediaMetadata({
          title: track.title,
          artist: track.reciter,
          album: track.album,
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
