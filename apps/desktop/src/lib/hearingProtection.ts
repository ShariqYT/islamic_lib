import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { isNativeDesktop } from "../services/adapters";
import { usePlayer } from "../stores/player";

let cachedSystemVolume: number | null = null;
let lastSystemCheck = 0;

/**
 * Query the Windows master output volume (0..100) via Tauri backend if available.
 */
export async function refreshSystemVolume(): Promise<number | null> {
  if (!isNativeDesktop) return null;
  const now = Date.now();
  if (now - lastSystemCheck < 2500) return cachedSystemVolume;
  lastSystemCheck = now;
  try {
    const level = await invoke<number | null>("get_system_volume");
    cachedSystemVolume = typeof level === "number" && Number.isFinite(level)
      ? Math.max(0, Math.min(100, Math.round(level))) : null;
  } catch {
    cachedSystemVolume = null;
  }
  return cachedSystemVolume;
}

/** When system output is unknown, still warn based on player volume alone. */
export function isHighHearingRisk(playerVolume: number, systemVolume: number | null): boolean {
  return playerVolume > 50 && (systemVolume === null || systemVolume >= 80);
}

/**
 * Hook that monitors app volume (`0..100`) and system volume (`0..100`).
 * Triggers the ear-protection popover ONLY when the user actively raises
 * the volume above 50% while system volume is high (>= 80%) or unavailable, never on
 * initial startup load.
 */
export function useHearingProtection() {
  const volume = usePlayer((s) => s.volume);
  const setVolume = usePlayer((s) => s.setVolume);
  const [sysVol, setSysVol] = useState<number | null>(cachedSystemVolume);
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
      isHighHearingRisk(volume, sysVol) &&
      volume > prev &&
      (prev <= 50 || (!hasDismissedThisSessionRef.current && !showWarningBanner))
    ) {
      if (!hasDismissedThisSessionRef.current) {
        setShowWarningBanner(true);
      }
    }
  }, [volume, sysVol, showWarningBanner]);

  const isEarRisk = isHighHearingRisk(volume, sysVol);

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
