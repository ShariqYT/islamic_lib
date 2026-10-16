"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

/** False during server rendering and hydration, true afterwards. Prevents hydration mismatches for browser-only state. */
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
