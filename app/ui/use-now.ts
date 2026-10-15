"use client";

import { useSyncExternalStore } from "react";

// One shared, minute-resolution clock for relative timestamps ("4h ago", "Today").
let current = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function tick() {
  current = Date.now();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    current = Date.now();
    timer = setInterval(tick, 60_000);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

function getSnapshot() {
  if (!current) current = Date.now();
  return current;
}

/**
 * Current time for rendering. Server and hydration renders use `serverNow`, so the markup matches;
 * afterwards the browser clock is used and refreshed every minute.
 */
export function useNow(serverNow: number) {
  return useSyncExternalStore(subscribe, getSnapshot, () => serverNow);
}
