"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";
import { morphSurface } from "@/app/ui/morph-surface";

/** Morph the actual dialog to and from the control that opened it, keeping it mounted on exit. */
export function useOriginDialog(onClose: () => void, origin?: RefObject<HTMLElement | null>) {
  const surface = useRef<HTMLDivElement | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const closing = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const mount = useCallback((node: HTMLDivElement | null) => {
    surface.current = node;
    if (!node) return;
    closing.current = false;
    trigger.current = origin?.current ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    morphSurface("dialog", trigger.current, node);
  }, [origin]);
  const close = useCallback(() => {
    if (closing.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !surface.current || !trigger.current?.isConnected) {
      closeRef.current();
      return;
    }
    closing.current = true;
    morphSurface("dialog", trigger.current, surface.current, true);
    timer.current = window.setTimeout(() => { closing.current = false; closeRef.current(); }, 400);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return { mount, close };
}
