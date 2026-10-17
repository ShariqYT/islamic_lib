"use client";

import { useCallback, useSyncExternalStore } from "react";
import { alertablePrayers, isPrayerMethod, type AsrMadhab, type PrayerMethodId } from "@/lib/prayer/times";
import { readMigratedLocalStorageItem, removeMigratedLocalStorageItem, writeMigratedLocalStorageItem } from "@/lib/storage/local-storage-migration";

/** Location and alert choices for prayer times. Kept on this device only — coordinates never leave it. */
export type PrayerSettings = {
  place: { label: string; latitude: number; longitude: number; timeZone?: string; source: "device" | "preset"; id?: string };
  method: PrayerMethodId;
  madhab: AsrMadhab;
  alerts: Partial<Record<(typeof alertablePrayers)[number], boolean>>;
  /** Minutes before the prayer time to alert (0 = at the time). */
  alertOffset: number;
};

const storageKey = "islamiclib-prayer-settings";
const changeEvent = "islamiclib-prayer-settings-change";
export const alertOffsets = [0, 5, 10, 15, 30] as const;

export function readPrayerSnapshot() {
  return readMigratedLocalStorageItem(storageKey) ?? "";
}

export function parsePrayerSettings(snapshot: string): PrayerSettings | null {
  try {
    const value = JSON.parse(snapshot || "null") as Partial<PrayerSettings> | null;
    if (!value || typeof value !== "object" || !value.place) return null;
    const { latitude, longitude, label } = value.place;
    if (typeof latitude !== "number" || typeof longitude !== "number" || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
    const alerts: PrayerSettings["alerts"] = {};
    for (const name of alertablePrayers) if (value.alerts?.[name] === true) alerts[name] = true;
    return {
      place: {
        label: typeof label === "string" && label ? label.slice(0, 80) : "Your location",
        latitude,
        longitude,
        timeZone: typeof value.place.timeZone === "string" ? value.place.timeZone : undefined,
        source: value.place.source === "preset" ? "preset" : "device",
        id: typeof value.place.id === "string" ? value.place.id : undefined,
      },
      method: isPrayerMethod(value.method) ? value.method : "MuslimWorldLeague",
      madhab: value.madhab === "shafi" ? "shafi" : "hanafi",
      alerts,
      alertOffset: alertOffsets.includes(value.alertOffset as (typeof alertOffsets)[number]) ? Number(value.alertOffset) : 0,
    };
  } catch {
    return null;
  }
}

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(changeEvent, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(changeEvent, listener);
  };
}

function write(value: PrayerSettings | null) {
  try {
    if (value) writeMigratedLocalStorageItem(storageKey, JSON.stringify(value));
    else removeMigratedLocalStorageItem(storageKey);
    window.dispatchEvent(new Event(changeEvent));
  } catch {
    // Storage unavailable; settings last for this visit only.
  }
}

export function usePrayerSettings() {
  const snapshot = useSyncExternalStore(subscribe, readPrayerSnapshot, () => "");
  const settings = parsePrayerSettings(snapshot);
  const save = useCallback((next: PrayerSettings) => write(next), []);
  const update = useCallback((patch: Partial<PrayerSettings>) => {
    const current = parsePrayerSettings(readPrayerSnapshot());
    if (current) write({ ...current, ...patch });
  }, []);
  const clear = useCallback(() => write(null), []);
  return { settings, save, update, clear };
}
