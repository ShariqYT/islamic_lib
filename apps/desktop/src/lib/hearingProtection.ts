import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";

let cachedSystemVolume = 100;
let lastSystemCheck = 0;

/**
 * Query the Windows master output volume (0..100) via Tauri backend if available.
 */
export async function refreshSystemVolume(): Promise<number> {
  if (!isNativeDesktop) return cachedSystemVolume;
  const now = Date.now();
  if (now - lastSystemCheck < 2500) return cachedSystemVolume;
  lastSystemCheck = now;
  try {
    const level = await invoke<number | null>("get_system_volume");
    if (typeof level === "number" && Number.isFinite(level)) {
      cachedSystemVolume = Math.max(0, Math.min(100, Math.round(level)));
    }
  } catch {
    // Fallback if OS endpoint check is unavailable
  }
  return cachedSystemVolume;
}

/**
 * Hook that monitors app volume (`0..100`) and system volume (`0..100`).
 * Triggers the ear-protection popover ONLY when the user actively raises
 * the volume above 50% while system volume is high (>= 80%), never on
 * initial startup load.
 */
export function useHearingProtection() {
  const volume = usePlayer((s) => s.volume);
  const setVolume = usePlayer((s) => s.setVolume);
  const [sysVol, setSysVol] = useState<number>(cachedSystemVolume);
  const [showWarningBanner, setShowWarningBanner] = useState(false);
  const prevVolRef = useRef<number>(volume);
  const hasDismissedThisSessionRef = useRef(false);

  useEffect(() => {
    void refreshSystemVolume().then(setSysVol);
    const id = window.setInterval(() => {
      void refreshSystemVolume().then(setSysVol);
    }, 5000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const prev = prevVolRef.current;
    prevVolRef.current = volume;

    if (volume <= 50) {
      setShowWarningBanner(false);
      hasDismissedThisSessionRef.current = false;
      return;
    }

    // Trigger when user crosses from <=50% to >50%, or raises volume above 50%
    // for the first time in this high-volume range while system volume >= 80%.
    if (
      sysVol >= 80 &&
      volume > prev &&
      (prev <= 50 || (!hasDismissedThisSessionRef.current && !showWarningBanner))
    ) {
      if (!hasDismissedThisSessionRef.current) {
        setShowWarningBanner(true);
      }
    }
  }, [volume, sysVol, showWarningBanner]);

  const isEarRisk = volume > 50 && sysVol >= 80;

  return {
    isEarRisk,
    showWarningBanner: isEarRisk && showWarningBanner,
    systemVolume: sysVol,
    dismissWarning: () => {
      hasDismissedThisSessionRef.current = true;
      setShowWarningBanner(false);
    },
    lowerToSafeVolume: () => {
      setVolume(50);
      setShowWarningBanner(false);
    },
  };
}
