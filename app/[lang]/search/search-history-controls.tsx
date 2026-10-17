"use client";
import { Checkbox } from "@/app/ui/checkbox";


import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { readMigratedLocalStorageItem, removeMigratedLocalStorageItem, writeMigratedLocalStorageItem } from "@/lib/storage/local-storage-migration";

const storageKey = "islamiclib-search-history";
const historyLimit = 10;
type SearchHistory = { enabled: boolean; searches: string[] };

function getSearchHistorySnapshot() {
  try {
    return readMigratedLocalStorageItem(storageKey) ?? "";
  } catch {
    return "";
  }
}

function subscribeSearchHistory(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("islamiclib-search-history-change", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("islamiclib-search-history-change", listener);
  };
}

function readSearchHistory(snapshot: string): SearchHistory | null {
  try {
    const value: unknown = JSON.parse(snapshot || "null");
    if (!value || typeof value !== "object") return null;
    const candidate = value as { enabled?: unknown; searches?: unknown };
    if (candidate.enabled !== true || !Array.isArray(candidate.searches)) return null;
    return {
      enabled: true,
      searches: candidate.searches
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim().slice(0, 120))
        .filter(Boolean)
        .slice(0, historyLimit),
    };
  } catch {
    return null;
  }
}

function writeSearchHistory(value: SearchHistory) {
  try {
    writeMigratedLocalStorageItem(storageKey, JSON.stringify(value));
    window.dispatchEvent(new Event("islamiclib-search-history-change"));
  } catch {
    // Browser storage can be unavailable in private or restricted contexts.
  }
}

export function SearchHistoryControls() {
  const controlsRef = useRef<HTMLDivElement>(null);
  const snapshot = useSyncExternalStore(subscribeSearchHistory, getSearchHistorySnapshot, () => "");
  const savedHistory = readSearchHistory(snapshot);
  const enabled = savedHistory?.enabled === true;
  const searches = savedHistory?.searches ?? [];
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    const form = controlsRef.current?.closest("form");
    if (!form) return;
    function rememberSearch() {
      if (!readSearchHistory(getSearchHistorySnapshot())?.enabled) return;
      const field = form?.querySelector<HTMLInputElement>('input[name="q"]');
      const term = field?.value.trim().slice(0, 120);
      if (!term) return;
      const current = readSearchHistory(getSearchHistorySnapshot())?.searches ?? [];
      const next = [term, ...current.filter((item) => item.toLocaleLowerCase() !== term.toLocaleLowerCase())].slice(0, historyLimit);
      writeSearchHistory({ enabled: true, searches: next });
    }
    form.addEventListener("submit", rememberSearch);
    return () => form.removeEventListener("submit", rememberSearch);
  }, []);

  function setRemembering(nextEnabled: boolean) {
    setAnnouncement(nextEnabled ? "Search history is on for this device." : "Search history was cleared from this device.");
    if (nextEnabled) {
      writeSearchHistory({ enabled: true, searches: [] });
    } else {
      try {
        removeMigratedLocalStorageItem(storageKey);
        window.dispatchEvent(new Event("islamiclib-search-history-change"));
      } catch { /* Storage may be unavailable. */ }
    }
  }

  function clearSearches() {
    writeSearchHistory({ enabled: true, searches: [] });
    setAnnouncement("Recent searches were cleared from this device.");
  }

  function repeatSearch(term: string) {
    const form = controlsRef.current?.closest("form");
    const field = form?.querySelector<HTMLInputElement>('input[name="q"]');
    if (!form || !field) return;
    field.value = term;
    form.requestSubmit();
  }

  return (
    <div className="search-history-controls" ref={controlsRef}>
      <label className="search-history-toggle">
        <Checkbox  checked={enabled} onCheckedChange={(checked) => setRemembering(checked)} />
        <span>Remember search terms on this device</span>
      </label>
      <p className="search-history-privacy">Off by default. Saved terms stay in this browser, are not sent to your account, and can be cleared here.</p>
      {enabled && searches.length > 0 && <div className="search-history-list">
        <div><h2>Recent searches</h2><button type="button" className="search-history-clear" onClick={clearSearches}>Clear history</button></div>
        <ul aria-label="Recent searches on this device">
          {searches.map((term) => <li key={term.toLocaleLowerCase()}><button type="button" onClick={() => repeatSearch(term)}>{term}</button></li>)}
        </ul>
      </div>}
      <p className="visually-hidden" role="status" aria-live="polite">{announcement}</p>
    </div>
  );
}
