/** Frame-rate independent attack and release, calibrated against 60 Hz. */
export function smoothVisualizerValue(previous: number, target: number, dt: number): number {
  const rate = target >= previous ? 0.5 : 0.13;
  const alpha = 1 - Math.pow(1 - rate, Math.max(0, Math.min(dt, .1)) * 60);
  return previous + (target - previous) * alpha;
}

/** Limit the number of bars so their minimum width and gaps fit any surface. */
export function visualizerBarCount(width: number, desired: number, available: number): number {
  return Math.max(1, Math.min(desired, available, Math.floor((Math.max(1, width) + 3) / 5)));
}
