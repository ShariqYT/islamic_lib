import { afterEach, describe, expect, it, vi } from "vitest";
import {
  readMigratedLocalStorageItem,
  removeMigratedLocalStorageItem,
  writeMigratedLocalStorageItem,
} from "@/lib/storage/local-storage-migration";

const entries = new Map<string, string>();
const storage = {
  getItem: (key: string) => entries.get(key) ?? null,
  setItem: (key: string, value: string) => { entries.set(key, value); },
  removeItem: (key: string) => { entries.delete(key); },
};

describe("IslamicLib local storage migration", () => {
  afterEach(() => {
    entries.clear();
    vi.unstubAllGlobals();
  });

  it("moves existing preferences to the new brand key without losing the value", () => {
    vi.stubGlobal("window", { localStorage: storage });
    entries.set("nasheedlibrary-theme", "dark");

    expect(readMigratedLocalStorageItem("islamiclib-theme")).toBe("dark");
    expect(entries.get("islamiclib-theme")).toBe("dark");
    expect(entries.has("nasheedlibrary-theme")).toBe(false);
  });

  it("keeps the current key when both versions exist", () => {
    vi.stubGlobal("window", { localStorage: storage });
    entries.set("islamiclib-quran-bookmarks", "new");
    entries.set("nasheedlibrary-quran-bookmarks", "old");

    expect(readMigratedLocalStorageItem("islamiclib-quran-bookmarks")).toBe("new");
    expect(entries.get("nasheedlibrary-quran-bookmarks")).toBe("old");
  });

  it("migrates reminder occurrence keys that include a dynamic identifier", () => {
    vi.stubGlobal("window", { localStorage: storage });
    entries.set("nasheedlibrary-reminder-fired:fajr-2026-10-17", "1792200000000");

    expect(readMigratedLocalStorageItem("islamiclib-reminder-fired:fajr-2026-10-17")).toBe("1792200000000");
    expect(entries.has("nasheedlibrary-reminder-fired:fajr-2026-10-17")).toBe(false);
  });

  it("writes and clears both the current key and its predecessor", () => {
    vi.stubGlobal("window", { localStorage: storage });
    entries.set("nasheedlibrary-search-history", "old");

    writeMigratedLocalStorageItem("islamiclib-search-history", "new");
    expect(entries.get("islamiclib-search-history")).toBe("new");
    expect(entries.has("nasheedlibrary-search-history")).toBe(false);

    removeMigratedLocalStorageItem("islamiclib-search-history");
    expect(entries.has("islamiclib-search-history")).toBe(false);
  });
});
