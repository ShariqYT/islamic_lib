import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";

/** A short, theme-aware launch transition, without waiting for a library scan. */
export function StartupSplash() {
  const powerMode = usePlayer((s) => s.powerMode);
  // Changing settings later must not restart the launch sequence.
  const initialPowerMode = useRef(powerMode);
  const [phase, setPhase] = useState<"show" | "leaving" | "done">("show");

  useEffect(() => {
    let cancelled = false;
    let secondFrame = 0;
    let leaveTimer = 0;
    let fontTimer = 0;
    const reduced = initialPowerMode.current === "power-saver" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();

    // Wait for a painted themed frame before revealing the native window.
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        if (isNativeDesktop) {
          const root = document.documentElement;
          void invoke("reapply_window_effects", {
            mode: root.dataset.mode ?? "dark",
            powerMode: root.dataset.power ?? "balanced",
            surfaceMaterial: root.dataset.material ?? "acrylic",
          }).catch(() => {});
          void invoke("show_main_window").catch(() => {});
        }
      });
    });

    // Fonts are best-effort; never hold startup indefinitely for them.
    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    const fontDeadline = new Promise<void>((resolve) => { fontTimer = window.setTimeout(resolve, 300); });
    void Promise.race([fontsReady, fontDeadline]).then(() => {
      if (cancelled) return;
      const hold = reduced ? 0 : Math.max(0, 720 - (performance.now() - start));
      leaveTimer = window.setTimeout(() => setPhase("leaving"), hold);
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
      window.clearTimeout(fontTimer);
      window.clearTimeout(leaveTimer);
    };
  }, []);

  useEffect(() => {
    if (phase !== "leaving") return;
    const reduced = initialPowerMode.current === "power-saver" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setPhase("done"), reduced ? 0 : 380);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === "done") return null;

  return (
    <div className={`startup-splash startup-splash-themed ${phase === "leaving" ? "is-leaving" : ""}`}
      role="status" aria-label="IslamicLib is starting" aria-hidden={phase === "leaving"}>
      <div className="splash-ambient-glow" aria-hidden="true" />
      <div className="splash-inner">
        <div className="splash-emblem-stage" aria-hidden="true">
          <div className="splash-orbit splash-orbit-outer" />
          <div className="splash-orbit splash-orbit-inner" />
          <div className="splash-emblem-themed">
            <svg viewBox="0 0 96 96" className="splash-emblem-svg">
              <path d="M24 74V44C24 28 36 18 48 14C60 18 72 28 72 44V74H24Z"
                fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
              <circle cx="48" cy="27" r="2.6" fill="currentColor" />
              <rect x="35" y="48" width="5" height="18" rx="2.5" fill="currentColor" opacity="0.75" />
              <rect x="45.5" y="38" width="5" height="28" rx="2.5" fill="currentColor" />
              <rect x="56" y="44" width="5" height="22" rx="2.5" fill="currentColor" opacity="0.85" />
            </svg>
          </div>
        </div>
        <div className="splash-brand">
          <h1 className="splash-word-themed">IslamicLib</h1>
          <p className="splash-tag-themed">A quieter moment, just for you.</p>
        </div>
      </div>
      <div className="splash-loading" aria-hidden="true">
        <span className="splash-loading-indicator"><i /></span>
        <span>Getting things ready</span>
      </div>
    </div>
  );
}
