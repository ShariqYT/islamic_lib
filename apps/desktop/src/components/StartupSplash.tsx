import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";

/**
 * Theme-adaptive startup splash screen.
 * Matches the user's active theme, appearance mode (light/dark), and accent color,
 * and signals Tauri (`show_main_window`) on first paint so the OS window never
 * flashes an empty border or blank acrylic frame before the UI is ready.
 */
export function StartupSplash() {
  const powerMode = usePlayer((s) => s.powerMode);
  const [phase, setPhase] = useState<"show" | "leaving" | "done">("show");

  useEffect(() => {
    // Reveal the native window only after the first themed frame has painted.
    const rafId = window.requestAnimationFrame(() => {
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

    const reduce =
      powerMode === "power-saver" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let leaveTimer = 0;
    let failsafeTimer = 0;
    let goneTimer = 0;

    const documentWithFonts = document as Document & {
      fonts?: { ready: Promise<unknown> };
    };
    const fontsReady = documentWithFonts.fonts?.ready ?? Promise.resolve();

    void Promise.race([
      fontsReady,
      new Promise((resolve) => window.setTimeout(resolve, 900)),
    ]).then(() => {
      const elapsed = performance.now() - start;
      const hold = reduce ? 60 : Math.max(0, 580 - elapsed);
      leaveTimer = window.setTimeout(() => setPhase("leaving"), hold);
    });

    failsafeTimer = window.setTimeout(() => setPhase("leaving"), 2200);
    goneTimer = window.setTimeout(() => setPhase("done"), 2900);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(leaveTimer);
      window.clearTimeout(failsafeTimer);
      window.clearTimeout(goneTimer);
    };
  }, [powerMode]);

  useEffect(() => {
    if (phase !== "leaving") return;
    const duration = powerMode === "power-saver" ? 0 : 420;
    const timer = window.setTimeout(() => setPhase("done"), duration);
    return () => window.clearTimeout(timer);
  }, [phase, powerMode]);

  if (phase === "done") return null;

  return (
    <div
      className={`startup-splash startup-splash-themed ${phase === "leaving" ? "is-leaving" : ""}`}
      role="status"
      aria-label="IslamicLib Player is starting"
      aria-hidden={phase === "leaving"}
    >
      <div className="splash-ambient-glow" aria-hidden="true" />
      <div className="splash-inner">
        <div className="splash-emblem-themed">
          <div className="splash-emblem-ring" aria-hidden="true" />
          <svg
            viewBox="0 0 96 96"
            className="splash-emblem-svg"
            aria-hidden="true"
          >
            {/* Mihrab arch silhouette */}
            <path
              d="M24 74V44C24 28 36 18 48 14C60 18 72 28 72 44V74H24Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Eight-pointed star at apex */}
            <circle cx="48" cy="27" r="2.6" fill="currentColor" />
            {/* Studio audio bars inside arch */}
            <rect x="35" y="48" width="5" height="18" rx="2.5" fill="currentColor" opacity="0.75" />
            <rect x="45.5" y="38" width="5" height="28" rx="2.5" fill="currentColor" />
            <rect x="56" y="44" width="5" height="22" rx="2.5" fill="currentColor" opacity="0.85" />
          </svg>
        </div>

        <h1 className="splash-word-themed">IslamicLib</h1>
        <div className="splash-caps-themed">P&thinsp;L&thinsp;A&thinsp;Y&thinsp;E&thinsp;R</div>

        <div className="splash-divider-themed" aria-hidden="true">
          <span />
          <i>✦</i>
          <span />
        </div>

        <p className="splash-tag-themed">Made for stillness.</p>

        <div className="splash-progress-themed" aria-hidden="true">
          <span />
        </div>
        <span className="splash-status-label">Preparing your listening room…</span>
      </div>
      <div className="splash-foot-themed" aria-hidden="true">
        ISLAMICLIB · DESKTOP STUDIO EDITION
      </div>
    </div>
  );
}
