"use client";

import { useCallback, useSyncExternalStore } from "react";
import { defaultTranslation, isTranslationCode, isValidVerse, type QuranTranslationCode } from "@/lib/quran/meta";
import { isTafsirSlug } from "@/lib/quran/tafsir";
import { readMigratedLocalStorageItem, removeMigratedLocalStorageItem, writeMigratedLocalStorageItem } from "@/lib/storage/local-storage-migration";

/**
 * Reading preferences, bookmarks and the last-read position live in this browser only. They are
 * small, private and work for guests, so they never touch the account.
 */
const keys = {
  preferences: "islamiclib-quran-preferences",
  bookmarks: "islamiclib-quran-bookmarks",
  lastRead: "islamiclib-quran-last-read",
} as const;
const changeEvent = "islamiclib-quran-change";

export type QuranPreferences = {
  translation: QuranTranslationCode;
  showTranslation: boolean;
  showTransliteration: boolean;
  /** Arabic text size step, 0 (compact) to 4 (largest). */
  arabicSize: number;
  autoScroll: boolean;
  /** Word-by-word meanings under each verse. */
  wordByWord: boolean;
  /** Memorisation: blur the Arabic until it is tapped. */
  hideArabic: boolean;
  /** Preferred commentary (slug from lib/quran/tafsir); empty picks one for the translation language. */
  tafsir: string;
};
export type QuranBookmark = { surah: number; verse: number; addedAt: number };
export type QuranLastRead = { surah: number; verse: number; at: number };

export const defaultPreferences: QuranPreferences = { translation: defaultTranslation, showTranslation: true, showTransliteration: true, arabicSize: 2, autoScroll: true, wordByWord: false, hideArabic: false, tafsir: "" };

function read(key: string) {
  return readMigratedLocalStorageItem(key) ?? "";
}

function write(key: string, value: unknown) {
  try {
    if (value === null) removeMigratedLocalStorageItem(key);
    else writeMigratedLocalStorageItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(changeEvent));
  } catch {
    // Storage can be unavailable in private browsing; the reader still works for this visit.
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

function parse(snapshot: string): unknown {
  try { return JSON.parse(snapshot || "null"); } catch { return null; }
}

export function parsePreferences(snapshot: string): QuranPreferences {
  const value = parse(snapshot) as Partial<QuranPreferences> | null;
  if (!value || typeof value !== "object") return defaultPreferences;
  return {
    translation: isTranslationCode(value.translation) ? value.translation : defaultPreferences.translation,
    showTranslation: typeof value.showTranslation === "boolean" ? value.showTranslation : defaultPreferences.showTranslation,
    showTransliteration: typeof value.showTransliteration === "boolean" ? value.showTransliteration : defaultPreferences.showTransliteration,
    arabicSize: Number.isInteger(value.arabicSize) && Number(value.arabicSize) >= 0 && Number(value.arabicSize) <= 4 ? Number(value.arabicSize) : defaultPreferences.arabicSize,
    autoScroll: typeof value.autoScroll === "boolean" ? value.autoScroll : defaultPreferences.autoScroll,
    wordByWord: typeof value.wordByWord === "boolean" ? value.wordByWord : defaultPreferences.wordByWord,
    hideArabic: typeof value.hideArabic === "boolean" ? value.hideArabic : defaultPreferences.hideArabic,
    tafsir: isTafsirSlug(value.tafsir) ? value.tafsir : defaultPreferences.tafsir,
  };
}

export function parseBookmarks(snapshot: string): QuranBookmark[] {
  const value = parse(snapshot);
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is QuranBookmark => Boolean(item) && typeof item === "object" && isValidVerse(Number(item.surah), Number(item.verse)))
    .map((item) => ({ surah: Number(item.surah), verse: Number(item.verse), addedAt: Number(item.addedAt) || 0 }))
    .slice(0, 300);
}

export function parseLastRead(snapshot: string): QuranLastRead | null {
  const value = parse(snapshot) as Partial<QuranLastRead> | null;
  if (!value || typeof value !== "object" || !isValidVerse(Number(value.surah), Number(value.verse))) return null;
  return { surah: Number(value.surah), verse: Number(value.verse), at: Number(value.at) || 0 };
}

export function useQuranPreferences() {
  const snapshot = useSyncExternalStore(subscribe, () => read(keys.preferences), () => "");
  const preferences = parsePreferences(snapshot);
  const update = useCallback((patch: Partial<QuranPreferences>) => {
    write(keys.preferences, { ...parsePreferences(read(keys.preferences)), ...patch });
  }, []);
  return [preferences, update] as const;
}

export function useQuranBookmarks() {
  const snapshot = useSyncExternalStore(subscribe, () => read(keys.bookmarks), () => "");
  const bookmarks = parseBookmarks(snapshot);
  const toggle = useCallback((surah: number, verse: number) => {
    const current = parseBookmarks(read(keys.bookmarks));
    const exists = current.some((item) => item.surah === surah && item.verse === verse);
    write(keys.bookmarks, exists ? current.filter((item) => item.surah !== surah || item.verse !== verse) : [{ surah, verse, addedAt: Date.now() }, ...current]);
    return !exists;
  }, []);
  const clear = useCallback(() => write(keys.bookmarks, null), []);
  return { bookmarks, toggle, clear };
}

export function useQuranLastRead() {
  const snapshot = useSyncExternalStore(subscribe, () => read(keys.lastRead), () => "");
  return parseLastRead(snapshot);
}

export function saveLastRead(surah: number, verse: number) {
  const current = parseLastRead(read(keys.lastRead));
  if (current?.surah === surah && current.verse === verse) return;
  write(keys.lastRead, { surah, verse, at: Date.now() });
}
