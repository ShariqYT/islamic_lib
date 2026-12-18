"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { morphSurface } from "@/app/ui/morph-surface";

/** Morph the actual dialog to and from the control that opened it, keeping it mounted on exit. */
export function useOriginDialog(onClose: () => void, origin?: RefObject<HTMLElement | null>) {
  const surface = useRef<HTMLDivElement | null>(null);
  const [surfaceElement, setSurfaceElement] = useState<HTMLDivElement | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const closing = useRef(false);
  const mount = useCallback((node: HTMLDivElement | null) => setSurfaceElement(node), []);

  useLayoutEffect(() => {
    surface.current = surfaceElement;
    if (!surfaceElement) return;
    closing.current = false;
    trigger.current = origin?.current ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    morphSurface("dialog", trigger.current, surfaceElement);
  }, [origin, surfaceElement]);

  const close = useCallback(() => {
    if (closing.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !surface.current || !trigger.current?.isConnected) {
      onClose();
      return;
    }
    closing.current = true;
    morphSurface("dialog", trigger.current, surface.current, true);
    timer.current = window.setTimeout(() => { closing.current = false; onClose(); }, 400);
  }, [onClose]);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [mount, close] as const;
}
