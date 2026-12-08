/**
 * High-frequency playback clock.
 *
 * The precise playhead moves several times a second. Keeping it in the player
 * context value would re-render every `usePlayer()` consumer (12 screens and
 * panels) at that rate, even though only the seek bars actually display it.
 * This module is a tiny external store so just the components that draw the
 * playhead subscribe — everything else re-renders on track/state changes only.
 *
 * `useSyncExternalStore` gives us tear-free reads without a provider, and the
 * store is write-through cheap: one assignment plus a fan-out to N seek bars.
 */
import { useSyncExternalStore } from 'react';

let current = 0;
const listeners = new Set<() => void>();

export function getPlaybackSeconds(): number {
  return current;
}

export function setPlaybackSeconds(next: number): void {
  const value = Number.isFinite(next) && next > 0 ? next : 0;
  // Sub-frame writes are invisible; skip the fan-out noise.
  if (Math.abs(value - current) < 0.02) return;
  current = value;
  for (const listener of listeners) listener();
}

export function resetPlaybackSeconds(): void {
  if (current === 0) return;
  current = 0;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Reactive playhead for seek bars / time labels only. */
export function usePlaybackSeconds(): number {
  return useSyncExternalStore(subscribe, getPlaybackSeconds, getPlaybackSeconds);
}
