import { useEffect, useRef } from "react";
import { usePlayer } from "../stores/player";

/**
 * Frame-synced playback position.
 *
 * The store advances `elapsed` in whole seconds (simulated ticks in the
 * browser preview, `timeupdate` in the native engine). YouTube's timeline
 * glides continuously, so we keep a sub-second anchor — the last known whole
 * second and the moment it was set — and advance it by wall-clock time ×
 * playback rate while playing. Result: silky progress without re-rendering
 * React at 60fps; consumers patch styles imperatively.
 */

let anchorSecond = 0;
let anchorAt = 0;
let seeded = false;

usePlayer.subscribe((state) => {
  const precise = state.elapsedFloat ?? state.elapsed;
  if (precise !== anchorSecond) {
    anchorSecond = precise;
    anchorAt = performance.now();
  }
});

function liveSeconds(duration: number): number {
  const state = usePlayer.getState();
  const precise = state.elapsedFloat ?? state.elapsed;
  if (!seeded) {
    anchorSecond = precise;
    anchorAt = performance.now();
    seeded = true;
  }
  if (!state.playing || duration <= 0) {
    return Math.min(Math.max(precise, 0), Math.max(duration, 0));
  }
  const advanced = ((performance.now() - anchorAt) / 1000) * (state.speed || 1);
  return Math.min(Math.max(anchorSecond + advanced, 0), duration);
}

export function liveProgressPercent(duration: number): number {
  if (duration <= 0) return 0;
  return Math.min(100, (liveSeconds(duration) / duration) * 100);
}

/**
 * Attach a rAF loop that invokes `apply(seconds, pct)` every frame for the
 * lifetime of the component. `apply` should mutate DOM styles directly.
 * Also returns `scrubTo` for immediate visual feedback during drags.
 */
export function useLiveProgress(duration: number, apply: (seconds: number, pct: number) => void) {
  const applyRef = useRef(apply);
  applyRef.current = apply;
  const durationRef = useRef(duration);
  durationRef.current = duration;

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const d = durationRef.current;
      if (d <= 0) return;
      const seconds = liveSeconds(d);
      applyRef.current(seconds, Math.min(100, (seconds / d) * 100));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return {
    scrubTo(seconds: number) {
      const d = durationRef.current;
      if (d <= 0) return;
      const clamped = Math.min(Math.max(seconds, 0), d);
      // Re-anchor so the loop agrees with the scrub instead of fighting it.
      anchorSecond = clamped;
      anchorAt = performance.now();
      applyRef.current(clamped, (clamped / d) * 100);
    },
  };
}
