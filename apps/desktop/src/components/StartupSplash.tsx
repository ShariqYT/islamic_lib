import { useEffect, useState } from "react";

/**
 * Startup splash — a short full-window brand moment on launch, mirroring the
 * MSI installer's navy-and-gold identity. It waits for the brand art and the
 * fonts to settle (with a sane failsafe), holds briefly so it doesn't flash,
 * then dissolves. Reduced-motion users see no hold at all.
 */
export function StartupSplash() {
  const [phase, setPhase] = useState<"show" | "leaving" | "done">("show");

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let leaveTimer = 0;
    let failsafeTimer = 0;
    let goneTimer = 0;

    const documentWithFonts = document as Document & {
      fonts?: { ready: Promise<unknown> };
    };
    const fontsReady = documentWithFonts.fonts?.ready ?? Promise.resolve();
    const artReady = new Promise<void>((resolve) => {
      const img = new Image();
      img.onload = () => resolve();
      img.onerror = () => resolve();
      img.src = "/brand/universal-artwork.jpg";
    });

    void Promise.race([
      Promise.all([fontsReady, artReady]),
      new Promise((resolve) => window.setTimeout(resolve, 1600)),
    ]).then(() => {
      const elapsed = performance.now() - start;
      const hold = reduce ? 0 : Math.max(0, 1000 - elapsed);
      leaveTimer = window.setTimeout(() => setPhase("leaving"), hold);
    });

    failsafeTimer = window.setTimeout(() => setPhase("leaving"), 4000);
    goneTimer = window.setTimeout(() => setPhase("done"), 5200);

    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(failsafeTimer);
      window.clearTimeout(goneTimer);
    };
  }, []);

  // When leaving begins, clear the splash from the tree after the dissolve.
  useEffect(() => {
    if (phase !== "leaving") return;
    const timer = window.setTimeout(() => setPhase("done"), 700);
    return () => window.clearTimeout(timer);
  }, [phase]);

  if (phase === "done") return null;

  return (
    <div
      className={`startup-splash ${phase === "leaving" ? "is-leaving" : ""}`}
      role="status"
      aria-label="IslamicLib Player is starting"
      aria-hidden={phase === "leaving"}
    >
      <div className="splash-inner">
        <div className="splash-emblem">
          <img src="/brand/universal-artwork.jpg" alt="" draggable={false} />
        </div>
        <h1 className="splash-word">IslamicLib</h1>
        <div className="splash-caps">P&thinsp;L&thinsp;A&thinsp;Y&thinsp;E&thinsp;R</div>
        <div className="splash-divider" aria-hidden="true">
          <span />
          <i>✦</i>
          <span />
        </div>
        <p className="splash-tag">Made for stillness.</p>
        <div className="splash-progress" aria-hidden="true">
          <span />
        </div>
      </div>
      <div className="splash-foot" aria-hidden="true">
        ISLAMICLIB · NASHEED PLAYER
      </div>
    </div>
  );
}
