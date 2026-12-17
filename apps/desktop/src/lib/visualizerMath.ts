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

/** Blend RMS and peak energy across each logarithmically spaced frequency band. */
export function frequencyBandLevel(data: Uint8Array, index: number, count: number): number {
  if (!data.length || count <= 0) return 0;
  const endBin = Math.max(1, Math.floor(data.length * .72));
  const start = Math.min(endBin - 1, Math.floor(Math.pow(index / count, 2.1) * endBin));
  const end = Math.min(endBin, Math.max(start + 1, Math.ceil(Math.pow((index + 1) / count, 2.1) * endBin)));
  let sum = 0, peak = 0;
  for (let i = start; i < end; i++) {
    const value = (data[i] ?? 0) / 255;
    sum += value * value;
    peak = Math.max(peak, value);
  }
  return Math.sqrt(sum / (end - start)) * .75 + peak * .25;
}
