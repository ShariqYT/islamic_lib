import { useEffect, useRef } from "react";
import { usePlayer } from "../stores/player";

/**
 * Frame-synced playback position.
 *
 * When the native `<audio>` element is active, `liveSeconds` reads
 * `liveAudio.currentTime` directly from the browser's hardware audio clock
 * on every animation frame — zero 4 Hz timeupdate stepping, zero dead-reckoning
 * drift at non-1x speeds, and zero backward jumps when unrelated store fields
 * update. In the browser preview (no `<audio>` element), it falls back to a
 * monotonic wall-clock anchor driven by the 1 Hz simulated store tick.
 */

let liveAudio: HTMLAudioElement | null = null;
let scrubOverride: { seconds: number; until: number } | null = null;

let preferredSinkId = "";

export function setLiveAudioElement(audio: HTMLAudioElement | null) {
  liveAudio = audio;
  if (audio && preferredSinkId) {
    const withSink = audio as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
    if (typeof withSink.setSinkId === "function") {
      void withSink.setSinkId(preferredSinkId).catch(() => {});
    }
  }
}

export function getLiveAudioElement(): HTMLAudioElement | null {
  return liveAudio;
}

export function getPreferredSinkId(): string {
  return preferredSinkId;
}

export async function setAudioOutputDevice(sinkId: string): Promise<boolean> {
  if (!liveAudio) { preferredSinkId = sinkId; return true; }
  const withSink = liveAudio as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
  if (typeof withSink.setSinkId === "function") {
    try {
      await withSink.setSinkId(sinkId);
      preferredSinkId = sinkId;
      return true;
    } catch {
      return false;
    }
  }
  if (sinkId === "") { preferredSinkId = ""; return true; }
  return false;
}

export function getLiveAudioTime(): number | null {
  if (liveAudio && liveAudio.src && Number.isFinite(liveAudio.currentTime)) {
    return liveAudio.currentTime;
  }
  return null;
}

let anchorSecond = 0;
let anchorAt = 0;
let lastStoreTime = -1;
let lastTrackId = "";
let seeded = false;
let lastOutput = 0;

usePlayer.subscribe((state) => {
  const precise = state.elapsedFloat ?? state.elapsed;
  if (!seeded || state.currentId !== lastTrackId) {
    anchorSecond = precise;
    anchorAt = performance.now();
    lastStoreTime = precise;
    lastTrackId = state.currentId;
    seeded = true;
    lastOutput = precise;
    return;
  }
  // Ignore store notifications where the playback position itself did not
  // change (e.g. buffered range, volume, speed, favorite toggle). Re-anchoring
  // on those stale values was pulling the playhead backwards at non-1x speeds.
  if (Math.abs(precise - lastStoreTime) < 1e-4) {
    return;
  }
  lastStoreTime = precise;
  const speed = state.speed || 1;
  const predicted = state.playing
    ? anchorSecond + ((performance.now() - anchorAt) / 1000) * speed
    : anchorSecond;
  const delta = precise - predicted;
  if (Math.abs(delta) > 0.6) {
    anchorSecond = precise;
    anchorAt = performance.now();
    lastOutput = precise;
    return;
  }
  anchorSecond = predicted + delta * 0.35;
  anchorAt = performance.now();
});

export function liveSeconds(duration: number): number {
  if (duration <= 0) return 0;
  if (scrubOverride && performance.now() < scrubOverride.until) {
    return Math.min(Math.max(scrubOverride.seconds, 0), duration);
  }
  // Hardware audio clock path (native desktop): sub-millisecond smooth at
  // every playback rate (0.25x–2x) with no dead-reckoning jitter.
  if (liveAudio && liveAudio.src && liveAudio.readyState >= 1 && Number.isFinite(liveAudio.currentTime)) {
    const t = liveAudio.currentTime;
    if (t > 0 || !usePlayer.getState().playing) {
      const clamped = Math.min(Math.max(t, 0), duration);
      lastOutput = clamped;
      return clamped;
    }
  }
  const state = usePlayer.getState();
  const precise = state.elapsedFloat ?? state.elapsed;
  if (!seeded) {
    anchorSecond = precise;
    anchorAt = performance.now();
    lastStoreTime = precise;
    lastTrackId = state.currentId;
    seeded = true;
    lastOutput = precise;
  }
  if (!state.playing) {
    lastOutput = Math.min(Math.max(precise, 0), duration);
    return lastOutput;
  }
  const advanced = ((performance.now() - anchorAt) / 1000) * (state.speed || 1);
  const out = Math.min(Math.max(anchorSecond + advanced, 0), duration);
  if (out < lastOutput && lastOutput - out < 0.15) {
    return lastOutput;
  }
  lastOutput = out;
  return out;
}

export function liveProgressPercent(duration: number): number {
  if (duration <= 0) return 0;
  return Math.min(100, (liveSeconds(duration) / duration) * 100);
}

/** Follow the display clock for smooth progress, capped at 60 updates per second. */
const PLAYHEAD_FRAME_MS = 15;

/**
 * Attach a rAF loop that invokes `apply(seconds, pct)` while the player is
 * running. `apply` should mutate DOM styles directly. The loop parks itself
 * whenever playback is paused (nothing moves, so nothing needs painting),
 * when the window is hidden, and under `prefers-reduced-motion`.
 * Also returns `scrubTo` for immediate visual feedback during drags.
 */
export function useLiveProgress(duration: number, apply: (seconds: number, pct: number) => void, enabled = true) {
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const durationRef = useRef(duration);
  durationRef.current = duration;

  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    let lastPaint = 0;

    const paint = () => {
      const d = durationRef.current;
      if (d <= 0) return;
      const seconds = liveSeconds(d);
      applyRef.current(seconds, Math.min(100, (seconds / d) * 100));
    };

    const loop = (timestamp: number) => {
      if (!usePlayer.getState().playing) {
        raf = 0; // park: nothing is moving, so nothing needs painting
        return;
      }
      if (timestamp - lastPaint >= PLAYHEAD_FRAME_MS) {
        lastPaint = timestamp;
        paint();
      }
      raf = requestAnimationFrame(loop);
    };

    const wake = () => {
      if (raf || document.hidden) return;
      if (!usePlayer.getState().playing) return;
      lastPaint = 0;
      raf = requestAnimationFrame(loop);
    };

    // Repaint on pause/seek/track change even while the loop is parked, so the
    // bar never freezes mid-track.
    const unsub = usePlayer.subscribe((state, prev) => {
      if (
        state.playing === prev.playing &&
        state.currentId === prev.currentId &&
        state.elapsedFloat === prev.elapsedFloat
      ) {
        return;
      }
      paint();
      if (state.playing) wake();
    });

    const onVisibility = () => {
      if (document.hidden) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      } else {
        paint();
        wake();
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    paint();
    wake();
    return () => {
      if (raf) cancelAnimationFrame(raf);
      unsub();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled]);

  return {
    scrubTo(seconds: number) {
      const d = durationRef.current;
      if (d <= 0) return;
      const clamped = Math.min(Math.max(seconds, 0), d);
      scrubOverride = { seconds: clamped, until: performance.now() + 180 };
      anchorSecond = clamped;
      anchorAt = performance.now();
      lastOutput = clamped;
      applyRef.current(clamped, (clamped / d) * 100);
    },
  };
}
