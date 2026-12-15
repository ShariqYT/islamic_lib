import { useLayoutEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

// A single unanimated blur layer prevents overlapping exiting/entering modals
// from becoming backdrop roots for each other in Chromium/WebView2.
const leases = new Set<symbol>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const snapshot = () => leases.size;

/** Release when exit starts, while keeping another open surface's blur intact. */
export function BackdropLease({ active = true }: { active?: boolean }) {
  useLayoutEffect(() => {
    if (!active) return;
    const id = Symbol("backdrop");
    leases.add(id);
    emit();
    return () => { leases.delete(id); emit(); };
  }, [active]);
  return null;
}

export function SharedBackdrop() {
  const count = useSyncExternalStore(subscribe, snapshot, () => 0);
  return count > 0 ? createPortal(<div className="shared-modal-blur" aria-hidden="true" />, document.body) : null;
}
