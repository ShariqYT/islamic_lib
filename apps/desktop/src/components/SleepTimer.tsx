import { useEffect, useRef, useState } from "react";
import { Moon, Timer, Check, X } from "lucide-react";
import { usePlayer } from "../stores/player";
import { HintTooltip } from "./ui/tooltip";
import type { SleepTimer as SleepTimerState } from "../types";

const DURATION_PRESETS = [5, 10, 15, 30, 45, 60];

function formatRemaining(ms: number): string {
  if (ms <= 0) return "Expired";
  const min = Math.floor(ms / 60000);
  const sec = Math.floor((ms % 60000) / 1000);
  return `${min}:${String(sec).padStart(2, "0")} left`;
}

/** Sleep timer — fades the player to silence after a chosen duration.
 *  `direction="up"` (default) opens the popover above the trigger, which is
 *  what the bottom player and Zen tools need; the full-screen header
 *  passes direction="down". */
export function SleepTimer({ onExpire, direction = "up" }: { onExpire: () => void; direction?: "up" | "down" }) {
  const sleepTimer = usePlayer((s) => s.sleepTimer);
  const setSleepTimer = usePlayer((s) => s.setSleepTimer);
  const clearSleepTimer = usePlayer((s) => s.clearSleepTimer);
  const [open, setOpen] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Tick down the remaining time.
  useEffect(() => {
    if (sleepTimer.kind === "off") {
      setRemaining(null);
      return;
    }
    let target: number;
    switch (sleepTimer.kind) {
      case "minutes":
        target = Date.now() + sleepTimer.value * 60_000;
        break;
      case "track": {
        // Track-end: estimate from the current track duration.
        const state = usePlayer.getState();
        const track = state.tracks.find((t) => t.id === state.currentId);
        target =
          Date.now() + Math.max(0, (track?.duration ?? 0) - state.elapsed) * 1000;
        break;
      }
      default:
        return;
    }
    const update = () => {
      const left = target - Date.now();
      setRemaining(left);
      if (left <= 0) {
        window.clearInterval(timerRef.current);
        clearSleepTimer();
        onExpire();
      }
    };
    update();
    timerRef.current = window.setInterval(update, 1000);
    return () => window.clearInterval(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sleepTimer, clearSleepTimer]);

  // Click-away to close the dropdown.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const active = sleepTimer.kind !== "off";
  const isChosen = (kind: SleepTimerState["kind"], value?: number) =>
    sleepTimer.kind === kind &&
    (value === undefined ||
      (sleepTimer.kind === "minutes" && sleepTimer.value === value));

  return (
    <div className="sleep-timer-wrap" ref={wrapRef}>
      <HintTooltip
        label={active ? `Sleep timer: ${formatRemaining(remaining ?? 0)}` : "Sleep timer"}
        side="top"
      >
        <button
          className={`icon-button ${active ? "is-active" : ""}`}
          aria-label={active ? `Sleep timer: ${formatRemaining(remaining ?? 0)}` : "Sleep timer"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <Moon size={17} />
          {active && remaining !== null && (
            <span className="icon-button-badge">{formatRemaining(remaining)}</span>
          )}
        </button>
      </HintTooltip>
      {open && (
        <div className={`sleep-timer-popover sleep-timer-${direction}`} role="menu">
          <div className="sleep-timer-head">
            <span className="sleep-timer-title">
              <Timer size={15} /> Sleep timer
            </span>
            {active && (
              <button
                className="text-button"
                onClick={() => {
                  clearSleepTimer();
                  setOpen(false);
                }}
                aria-label="Clear sleep timer"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <div className="sleep-timer-options">
            <button
              className={`sleep-timer-option ${isChosen("off") ? "chosen" : ""}`}
              onClick={() => {
                clearSleepTimer();
                setOpen(false);
              }}
            >
              {isChosen("off") && <Check size={14} />} Off
            </button>
            {DURATION_PRESETS.map((min) => (
              <button
                key={min}
                className={`sleep-timer-option ${isChosen("minutes", min) ? "chosen" : ""}`}
                onClick={() => {
                  setSleepTimer({ kind: "minutes", value: min });
                  setOpen(false);
                }}
              >
                {isChosen("minutes", min) && <Check size={14} />}
                {min} min
              </button>
            ))}
            <button
              className={`sleep-timer-option ${isChosen("track") ? "chosen" : ""}`}
              onClick={() => {
                setSleepTimer({ kind: "track" });
                setOpen(false);
              }}
            >
              {isChosen("track") && <Check size={14} />} End of track
            </button>
          </div>
          <p className="sleep-timer-note">
            {active
              ? `Fades playback to silence in ${formatRemaining(remaining ?? 0)}.`
              : "Stop playback automatically when you drift off."}
          </p>
        </div>
      )}
    </div>
  );
}

export type { SleepTimerState };
