import { useRef } from "react";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";
import { useLiveProgress } from "../lib/liveProgress";

/** Tell the playback engine to seek (native event) or the store (browser preview). */
export function seekTo(seconds: number) {
  if (isNativeDesktop)
    window.dispatchEvent(new CustomEvent("nasheed-seek", { detail: seconds }));
  else usePlayer.setState({ elapsed: seconds, elapsedFloat: seconds });
}

/**
 * YouTube-style seekbar: a fully transparent native <input type="range">
 * provides the interaction (click/drag/keyboard/ARIA slider) while the
 * visible track, buffered window, fill and thumb are separate overlay
 * layers positioned with sub-pixel precision from the rAF playhead loop.
 * No native thumb is rendered, so the thumb never quantizes to whole
 * pixels — it glides like YouTube's.
 */
export function SeekBar({
  duration,
  ariaLabel,
  className = "",
  defaultValue = 0,
}: {
  duration: number;
  ariaLabel: string;
  className?: string;
  defaultValue?: number;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fillRef = useRef<HTMLSpanElement | null>(null);
  const bufferedRef = useRef<HTMLSpanElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);

  const { scrubTo } = useLiveProgress(duration, (seconds, pct) => {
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
    const input = inputRef.current;
    if (input && document.activeElement !== input) {
      // Keep the invisible range in sync for keyboard interaction.
      input.value = String(seconds);
    }
  });

  return (
    <div className={`seekbar ${className}`}>
      <input
        ref={inputRef}
        className="seekbar-hit"
        type="range"
        min={0}
        step={0.01}
        max={duration || 1}
        defaultValue={Math.min(defaultValue, duration || 1)}
        onChange={(event) => {
          const seconds = Number(event.target.value);
          scrubTo(seconds);
          seekTo(seconds);
        }}
        aria-label={ariaLabel}
      />
      <div className="seekbar-track" aria-hidden="true">
        <span className="seekbar-buffered" ref={bufferedRef} />
        <span className="seekbar-fill" ref={fillRef} />
        <span className="seekbar-thumb" ref={thumbRef} />
      </div>
    </div>
  );
}
