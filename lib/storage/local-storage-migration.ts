/**
 * One-time localStorage key migration from the previous public brand namespace.
 * Keeps listener preferences and saved progress when existing installations update to IslamicLib.
 */
const legacyKeys: Record<string, string> = {
  "islamiclib-player": "nasheed-library-player",
  "islamiclib-theme": "nasheedlibrary-theme",
  "islamiclib-search-history": "nasheedlibrary-search-history",
  "islamiclib-prayer-settings": "nasheedlibrary-prayer-settings",
  "islamiclib-dhikr": "nasheedlibrary-dhikr",
  "islamiclib-quran-preferences": "nasheedlibrary-quran-preferences",
  "islamiclib-quran-bookmarks": "nasheedlibrary-quran-bookmarks",
  "islamiclib-quran-last-read": "nasheedlibrary-quran-last-read",
  "islamiclib-quran-khatam": "nasheedlibrary-quran-khatam",
};

const legacyPrefixes = [
  { current: "islamiclib-reminder-fired:", legacy: "nasheedlibrary-reminder-fired:" },
] as const;

function legacyKeyFor(key: string) {
  const exact = legacyKeys[key];
  if (exact) return exact;
  const prefix = legacyPrefixes.find((item) => key.startsWith(item.current));
  return prefix ? `${prefix.legacy}${key.slice(prefix.current.length)}` : null;
}

/** Reads the new key, moving the legacy value once if this is an existing installation. */
export function readMigratedLocalStorageItem(key: string): string | null {
  try {
    const current = window.localStorage.getItem(key);
    if (current !== null) return current;
    const previousKey = legacyKeyFor(key);
    if (!previousKey) return null;
    const previous = window.localStorage.getItem(previousKey);
    if (previous === null) return null;
    window.localStorage.setItem(key, previous);
    window.localStorage.removeItem(previousKey);
    return previous;
  } catch {
    return null;
  }
}

/** Writes to the new key and removes its migrated predecessor. */
export function writeMigratedLocalStorageItem(key: string, value: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
    const previousKey = legacyKeyFor(key);
    if (previousKey) window.localStorage.removeItem(previousKey);
  } catch {
    // Storage may be blocked or full; keep the current session usable.
  }
}

/** Removes both the current and legacy keys, so cleared data cannot be restored by a later read. */
export function removeMigratedLocalStorageItem(key: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(key);
    const previousKey = legacyKeyFor(key);
    if (previousKey) window.localStorage.removeItem(previousKey);
  } catch {
    // Storage can be unavailable in private or restricted contexts.
  }
}
