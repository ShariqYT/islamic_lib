/** Coordinate nested horizontal rows with the native page pager. */
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

interface PagerLockValue {
  locked: boolean;
  lock: () => void;
  unlock: () => void;
  register: (listener: ((locked: boolean) => void) | null) => void;
}
const PagerLockContext = createContext<PagerLockValue>({ locked: false, lock: () => {}, unlock: () => {}, register: () => {} });

export function PagerLockProvider({ children }: { children: React.ReactNode }) {
  const [locked, setLocked] = useState(false);
  const current = useRef(false);
  const listener = useRef<((value: boolean) => void) | null>(null);
  const update = useCallback((value: boolean) => {
    current.current = value;
    // Send the native command immediately, before a move can be intercepted.
    listener.current?.(value);
    setLocked(value);
  }, []);
  const lock = useCallback(() => update(true), [update]);
  const unlock = useCallback(() => update(false), [update]);
  const register = useCallback((fn: ((value: boolean) => void) | null) => {
    listener.current = fn;
    fn?.(current.current);
  }, []);
  const value = useMemo(() => ({ locked, lock, unlock, register }), [locked, lock, unlock, register]);
  return <PagerLockContext.Provider value={value}>{children}</PagerLockContext.Provider>;
}
export function usePagerLock(): PagerLockValue { return useContext(PagerLockContext); }
