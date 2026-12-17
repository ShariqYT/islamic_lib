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
      <div className="splash-inner">
        <svg className="splash-brand-mark" viewBox="0 0 512 512" aria-hidden="true">
          <path d="M126 315v-66c0-73 52-113 130-164 78 51 130 91 130 164v66" fill="none" stroke="currentColor" strokeWidth="27" strokeLinejoin="round" />
          <path d="M111 337c59-9 106 8 145 56 39-48 86-65 145-56l-12 27c-55-5-98 15-133 58-35-43-78-63-133-58z" fill="currentColor" />
          <path d="M145 317c44 1 81 17 111 51 30-34 67-50 111-51M214 239v45M256 211v86M298 239v45" fill="none" stroke="currentColor" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <h1 className="splash-wordmark">IslamicLib</h1>
        <span className="splash-edition">PLAYER</span>
      </div>
      <div className="splash-loading" aria-hidden="true">
        <span className="splash-loading-indicator"><i /></span>
        <span>Starting</span>
      </div>
    </div>
  );
}
