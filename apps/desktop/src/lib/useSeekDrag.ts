import { useCallback, useRef } from "react";
import type React from "react";
import { usePlayer } from "../stores/player";

/**
 * Shared pointer-scrub logic for seek sliders (expanded player, Zen mode and
 * the bottom bar). The hit area does its own pointer math — with pointer
 * capture the drag survives leaving the element — so a click at ANY x seeks
 * correctly (native <input type="range"> click/step quirks never apply) and
 * the drag scrubs continuously, YouTube-style. Keyboard arrows nudge ±5s for
 * accessibility. Visual feedback during drags comes from the caller
 * re-anchoring the live progress loop (scrubTo).
 */
export function useSeekDrag(duration: number, onScrub: (seconds: number) => void) {
  const hitRef = useRef<HTMLDivElement | null>(null);
  const durationRef = useRef(duration);
  durationRef.current = duration;
  const onScrubRef = useRef(onScrub);
  onScrubRef.current = onScrub;
  const draggingRef = useRef(false);

  const secondsFromClientX = useCallback((clientX: number) => {
    const el = hitRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return ratio * (durationRef.current || 0);
  }, []);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (durationRef.current <= 0) return;
      if (event.button !== 0) return;
      event.preventDefault();
      draggingRef.current = true;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* pointer capture is best-effort */
      }
      onScrubRef.current(secondsFromClientX(event.clientX));
    },
    [secondsFromClientX],
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingRef.current) return;
      onScrubRef.current(secondsFromClientX(event.clientX));
    },
    [secondsFromClientX],
  );

  const endDrag = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* pointer capture is best-effort */
    }
  }, []);

  const onKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    const d = durationRef.current;
    if (d <= 0) return;
    const precise =
      usePlayer.getState().elapsedFloat ?? usePlayer.getState().elapsed ?? 0;
    let target: number | null = null;
    if (event.key === "ArrowLeft") target = Math.max(0, precise - 5);
    else if (event.key === "ArrowRight") target = Math.min(d, precise + 5);
    else if (event.key === "Home") target = 0;
    else if (event.key === "End") target = d;
    if (target === null) return;
    event.preventDefault();
    event.stopPropagation();
    onScrubRef.current(target);
  }, []);

  return {
    hitRef,
    onPointerDown,
    onPointerMove,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onKeyDown,
  };
}
