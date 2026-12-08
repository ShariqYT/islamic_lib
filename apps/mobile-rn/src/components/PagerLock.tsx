/**
 * PagerLock — lets a nested horizontal strip claim the swipe gesture.
 *
 * The shell's `PagerView` intercepts horizontal drags on Android, so a scrollable
 * chip row inside a page can never scroll. Rows call `lock()` on drag start and
 * `unlock()` on release; the pager's `scrollEnabled` follows, which hands the
 * gesture to the row for its duration.
 */
import React, { createContext, useContext, useMemo, useState } from 'react';

interface PagerLockValue {
  locked: boolean;
  lock: () => void;
  unlock: () => void;
}

const PagerLockContext = createContext<PagerLockValue>({
  locked: false,
  lock: () => {},
  unlock: () => {},
});

export function PagerLockProvider({ children }: { children: React.ReactNode }) {
  const [locked, setLocked] = useState(false);
  const value = useMemo<PagerLockValue>(
    () => ({
      locked,
      // Reference-stable callbacks: a row passes these to PanResponder, which
      // rebuilds its handlers whenever they change identity.
      lock: () => setLocked(true),
      unlock: () => setLocked(false),
    }),
    [locked],
  );
  return <PagerLockContext.Provider value={value}>{children}</PagerLockContext.Provider>;
}

export function usePagerLock(): PagerLockValue {
  return useContext(PagerLockContext);
}
