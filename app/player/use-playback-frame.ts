"use client";

import { useEffect, useRef, type RefObject } from "react";

/** Sample the media clock only while the page is visible. No timers or network traffic. */
export function usePlaybackFrame(
  audioRef: RefObject<HTMLAudioElement | null>,
  audioKey: string,
  playing: boolean,
  buffering: boolean,
  onFrame: (seconds: number) => void,
) {
  const callback = useRef(onFrame);
  useEffect(() => { callback.current = onFrame; });

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    let frame = 0;
    let lastFrame = 0;
    const sample = () => {
      if (audio.readyState >= 1 && Number.isFinite(audio.currentTime)) callback.current(audio.currentTime);
    };
    const tick = (now: number) => {
      // Thirty frames per second is smooth without rerendering the UI at display refresh rate.
      if (now - lastFrame >= 32) { lastFrame = now; sample(); }
      frame = requestAnimationFrame(tick);
    };
    const sync = () => {
      sample();
      cancelAnimationFrame(frame);
      frame = 0;
      if (playing && !buffering && !audio.paused && !audio.ended && document.visibilityState === "visible") {
        lastFrame = 0;
        frame = requestAnimationFrame(tick);
      }
    };
    const events = ["playing", "pause", "waiting", "seeking", "seeked", "loadedmetadata", "timeupdate", "ended"] as const;
    for (const event of events) audio.addEventListener(event, sync);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      cancelAnimationFrame(frame);
      for (const event of events) audio.removeEventListener(event, sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [audioRef, audioKey, playing, buffering]);
}
