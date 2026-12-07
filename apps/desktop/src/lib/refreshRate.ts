/**
 * Monitor refresh-rate detection via rAF timestamp sampling.
 * The display's true rate can't be read from the DOM, so we measure the
 * median frame delta over ~30 frames and snap to the nearest common rate.
 * Cached for the session; falls back to 60 if measurement never completes.
 */

const KNOWN_RATES = [50, 60, 75, 90, 100, 120, 144, 165, 200, 240, 300, 360];

let detected: number | null = null;
let detecting = false;

export function detectRefreshRate(): void {
  if (detected !== null || detecting) return;
  if (typeof window === "undefined") return;
  detecting = true;
  let last = performance.now();
  const deltas: number[] = [];
  const step = (now: number) => {
    const delta = now - last;
    last = now;
    if (delta > 0 && delta < 100) deltas.push(delta);
    if (deltas.length < 30) {
      requestAnimationFrame(step);
      return;
    }
    const sorted = [...deltas].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)] ?? 16.7;
    const raw = 1000 / median;
    let best = Math.round(raw);
    for (const rate of KNOWN_RATES) {
      if (Math.abs(rate - raw) < Math.abs(best - raw)) best = rate;
    }
    detected = best;
    detecting = false;
  };
  requestAnimationFrame(step);
}

/** The detected monitor rate, or null while measurement is pending. */
export function getRefreshRate(): number | null {
  return detected;
}
