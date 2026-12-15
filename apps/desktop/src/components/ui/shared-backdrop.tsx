import { useLayoutEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

// A single unanimated blur layer prevents overlapping exiting/entering modals
// from becoming backdrop roots for each other in Chromium/WebView2.
const leases = new Set<symbol>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const snapshot = () => leases.size;

/** Mount inside the animated presence, so blur remains until exit completes. */
export function BackdropLease() {
  useLayoutEffect(() => {
    const id = Symbol("backdrop");
    leases.add(id);
    emit();
    return () => { leases.delete(id); emit(); };
  }, []);
  return null;
}

export function SharedBackdrop() {
  const count = useSyncExternalStore(subscribe, snapshot, () => 0);
  return count > 0 ? createPortal(<div className="shared-modal-blur" aria-hidden="true" />, document.body) : null;
}
