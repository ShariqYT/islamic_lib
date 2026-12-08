import { useEffect, useState } from "react";
import { isNativeDesktop } from "../services/adapters";
import { notify } from "../services/api";
import { usePlayer } from "../stores/player";

let cachedSystemVolume = 100;
let lastPolledAt = 0;
let lastWarnedAbove50 = false;

export async function refreshSystemVolume(): Promise<number> {
  if (!isNativeDesktop) return cachedSystemVolume;
  const now = Date.now();
  if (now - lastPolledAt < 4000) return cachedSystemVolume;
  lastPolledAt = now;
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    const vol = await invoke<number>("get_system_volume");
    if (typeof vol === "number" && Number.isFinite(vol) && vol >= 0 && vol <= 100) {
      cachedSystemVolume = Math.round(vol);
    }
  } catch {
    // Fallback: assume Windows master volume is at standard 100%
  }
  return cachedSystemVolume;
}

export function useHearingProtection() {
  const volume = usePlayer((s) => s.volume);
  const setVolume = usePlayer((s) => s.setVolume);
  const [systemVolume, setSystemVolume] = useState<number>(cachedSystemVolume);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    void refreshSystemVolume().then(setSystemVolume);
    const id = window.setInterval(() => {
      void refreshSystemVolume().then(setSystemVolume);
    }, 8000);
    return () => window.clearInterval(id);
  }, []);

  const isEarRisk = systemVolume >= 80 && volume > 50;

  useEffect(() => {
    if (isEarRisk && !lastWarnedAbove50) {
      lastWarnedAbove50 = true;
      setDismissed(false);
      notify(
        `High volume warning (${Math.round(volume)}%) — System volume is ≥80%. Listening above 50% for extended periods may damage your hearing.`,
      );
    } else if (!isEarRisk && volume <= 50) {
      lastWarnedAbove50 = false;
      setDismissed(false);
    }
  }, [isEarRisk, volume]);

  return {
    systemVolume,
    isEarRisk,
    showWarningBanner: isEarRisk && !dismissed,
    dismissWarning: () => setDismissed(true),
    lowerToSafeVolume: () => {
      setVolume(50);
      setDismissed(true);
    },
  };
}
