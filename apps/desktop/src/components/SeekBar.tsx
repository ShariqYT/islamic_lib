import { isCatalogDemo } from "../lib/catalogDemo";
import { useCallback, useRef } from "react";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";
import { useLiveProgress } from "../lib/liveProgress";
import { useSeekDrag } from "../lib/useSeekDrag";

/** Tell the playback engine to seek (native event) or the store (browser preview). */
export function seekTo(seconds: number) {
  const current = usePlayer.getState().tracks.find((track) => track.id === usePlayer.getState().currentId);
  if (isNativeDesktop || current?.path?.startsWith("blob:") || isCatalogDemo(current?.slug))
    window.dispatchEvent(new CustomEvent("nasheed-seek", { detail: seconds }));
  else usePlayer.setState({ elapsed: seconds, elapsedFloat: seconds });
}

/**
 * YouTube-style seekbar: a fully custom slider (role="slider") with pointer
 * capture and its own x→time math, while the visible track, buffered window,
 * fill and thumb are separate overlay layers positioned with sub-pixel
 * precision from the rAF playhead loop. Clicks anywhere seek; drags scrub
 * continuously — the thumb glides like YouTube's.
 */
export function SeekBar({
  duration,
  ariaLabel,
  className = "",
}: {
  duration: number;
  ariaLabel: string;
  className?: string;
}) {
  const fillRef = useRef<HTMLSpanElement | null>(null);
  const bufferedRef = useRef<HTMLSpanElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);

  const { scrubTo } = useLiveProgress(duration, (_seconds, pct) => {
    const fill = fillRef.current;
    if (fill) fill.style.width = `${pct}%`;
    const buffered = bufferedRef.current;
    if (buffered) {
      const bufferedSecs = usePlayer.getState().buffered;
      buffered.style.width = `${
        duration > 0 ? Math.min(100, (bufferedSecs / duration) * 100) : 0
      }%`;
    }
    const thumb = thumbRef.current;
    if (thumb) thumb.style.left = `${pct}%`;
  });

  const apply = useCallback((seconds: number) => {
    scrubTo(seconds);
    seekTo(seconds);
  }, [scrubTo]);
  const drag = useSeekDrag(duration, apply);

  const elapsed = usePlayer((s) => s.elapsed);

  return (
    <div
      ref={drag.hitRef}
      className={`seekbar ${className}`}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={Math.floor(duration) || 1}
      aria-valuenow={Math.min(Math.max(Math.floor(elapsed), 0), Math.floor(duration) || 1)}
      onPointerDown={drag.onPointerDown}
      onPointerMove={drag.onPointerMove}
      onPointerUp={drag.onPointerUp}
      onPointerCancel={drag.onPointerCancel}
      onKeyDown={drag.onKeyDown}
    >
      <div className="seekbar-track" aria-hidden="true">
        <span className="seekbar-buffered" ref={bufferedRef} />
        <span className="seekbar-fill" ref={fillRef} />
        <span className="seekbar-thumb" ref={thumbRef} />
      </div>
    </div>
  );
}
