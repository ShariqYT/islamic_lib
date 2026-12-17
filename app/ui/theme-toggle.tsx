"use client";
import { Toggle } from "@/app/ui/toggle";


import { useI18n } from "@/app/ui/i18n";
import { isLitePerformance } from "@/lib/perf/tier";
import { readMigratedLocalStorageItem, writeMigratedLocalStorageItem } from "@/lib/storage/local-storage-migration";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";

type Theme = "light" | "dark";
type ThemeViewTransition = { ready: Promise<void>; finished: Promise<void> };
type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => ThemeViewTransition;
};

const storageKey = "islamiclib-theme";
const themeColors: Record<Theme, string> = { light: "#f5f7fc", dark: "#10141f" };
const themeEvent = "islamiclib-theme-change";
const revealEasing = "cubic-bezier(0.4, 0, 0.2, 1)";

function readTheme(): Theme {
  try {
    const saved = readMigratedLocalStorageItem(storageKey);
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* Use the document or device preference when storage is unavailable. */ }
  const current = document.documentElement.dataset.theme;
  if (current === "light" || current === "dark") return current;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = themeColors[theme];
    meta.removeAttribute("media");
  }
}

function subscribeTheme(listener: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const sync = () => {
    applyTheme(readTheme());
    listener();
  };
  window.addEventListener("storage", sync);
  window.addEventListener(themeEvent, sync);
  media.addEventListener("change", sync);
  return () => {
    window.removeEventListener("storage", sync);
    window.removeEventListener(themeEvent, sync);
    media.removeEventListener("change", sync);
  };
}

export function ThemeToggle({ duration = 1000 }: { duration?: number }) {
  const { t } = useI18n();
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "light");
  const [isAnimating, setIsAnimating] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const animatingRef = useRef(false);

  useEffect(() => {
    applyTheme(readTheme());
  }, []);

  const commitTheme = useCallback((nextTheme: Theme) => {
    flushSync(() => {
      try { writeMigratedLocalStorageItem(storageKey, nextTheme); } catch { /* Keep this choice for the current visit. */ }
      applyTheme(nextTheme);
      window.dispatchEvent(new Event(themeEvent));
    });
  }, []);

  const toggleTheme = useCallback(async () => {
    const button = buttonRef.current;
    if (!button || animatingRef.current) return;

    const nextTheme: Theme = theme === "dark" ? "light" : "dark";
    const rect = button.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    ) + 2; // Cover the farthest corner completely, including fractional pixels.

    // A full-page clip-path reveal is expensive; lite devices (lib/perf/tier.ts) switch instantly.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || isLitePerformance()) {
      commitTheme(nextTheme);
      return;
    }

    animatingRef.current = true;
    setIsAnimating(true);
    try {
      const transitionDocument = document as ViewTransitionDocument;
      if (transitionDocument.startViewTransition && typeof document.documentElement.animate === "function") {
        const transition = transitionDocument.startViewTransition(() => commitTheme(nextTheme));
        await transition.ready;
        const reveal = document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${maxRadius}px at ${x}px ${y}px)`] },
          { duration, easing: revealEasing, pseudoElement: "::view-transition-new(root)" } as KeyframeAnimationOptions & { pseudoElement: string },
        );
        await reveal.finished;
        await transition.finished;
        return;
      }

      const overlay = document.getElementById("theme-transition-overlay");
      if (!overlay || typeof overlay.animate !== "function") {
        commitTheme(nextTheme);
        return;
      }
      overlay.style.backgroundColor = themeColors[nextTheme];
      overlay.style.clipPath = `circle(0px at ${x}px ${y}px)`;
      overlay.style.display = "block";
      const cover = overlay.animate(
        [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${maxRadius}px at ${x}px ${y}px)` }],
        { duration: duration / 2, easing: revealEasing, fill: "forwards" },
      );
      await cover.finished;
      commitTheme(nextTheme);
      const uncover = overlay.animate(
        [{ clipPath: `circle(${maxRadius}px at ${x}px ${y}px)` }, { clipPath: `circle(0px at ${x}px ${y}px)` }],
        { duration: duration / 2, easing: revealEasing, fill: "forwards" },
      );
      await uncover.finished;
    } catch {
      if (document.documentElement.dataset.theme !== nextTheme) commitTheme(nextTheme);
    } finally {
      const overlay = document.getElementById("theme-transition-overlay");
      if (overlay) {
        overlay.style.display = "none";
        overlay.style.clipPath = "circle(0px at 50% 50%)";
      }
      animatingRef.current = false;
      setIsAnimating(false);
    }
  }, [commitTheme, duration, theme]);

  return <Toggle
    ref={buttonRef}
    className="theme-toggle"
    type="button"
    aria-label={theme === "dark" ? t.header.switchToLight : t.header.switchToDark}
    pressed={theme === "dark"}
    title={theme === "dark" ? t.header.switchToLight : t.header.switchToDark}
    onClick={() => void toggleTheme()}
    disabled={isAnimating}
  >
    <span className="theme-toggle-icon theme-toggle-icon-light" aria-hidden="true"><Moon size={17} /></span>
    <span className="theme-toggle-icon theme-toggle-icon-dark" aria-hidden="true"><Sun size={17} /></span>
    <span className="theme-toggle-label theme-toggle-label-light">Dark</span>
    <span className="theme-toggle-label theme-toggle-label-dark">Light</span>
  </Toggle>;
}
