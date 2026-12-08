import { useEffect, useMemo, useState } from "react";
import { Check, Download, HardDrive, Play, RefreshCw, Search, Trash2, X } from "lucide-react";
import { usePlayer } from "../stores/player";
import { Button } from "../components/ui/button";
import { formatBytes, removeDownload, trackFromDownload } from "../services/downloads";
import { listDownloadedFiles, notify } from "../services/api";
import { isNativeDesktop } from "../services/adapters";
import { matchesSearchQuery } from "../lib/format";
import type { DownloadedTrack } from "../types";

export function DownloadsPage() {
  const signedInEmail = usePlayer((s) => s.signedInEmail);
  const downloads = usePlayer((s) => s.downloads);
  const downloadingSlugs = usePlayer((s) => s.downloadingSlugs);
  const addOnlineTracks = usePlayer((s) => s.addOnlineTracks);
  const play = usePlayer((s) => s.play);
  const [busySlug, setBusySlug] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const entries = useMemo(
    () => Object.values(downloads).sort((a, b) => b.at - a.at),
    [downloads],
  );
  const visibleEntries = useMemo(
    () =>
      searchQuery.trim()
        ? entries.filter((e) =>
            matchesSearchQuery([e.title, e.reciter, e.album, e.filename], searchQuery),
          )
        : entries,
    [entries, searchQuery],
  );
  const totalBytes = entries.reduce((sum, e) => sum + e.sizeBytes, 0);

  // Rebuild Track objects for the library when downloads load from disk.
  useEffect(() => {
    if (entries.length) addOnlineTracks(entries.map(trackFromDownload));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries.length]);

  const refresh = async () => {
    if (!isNativeDesktop) return;
    setRefreshing(true);
    try {
      const files = await listDownloadedFiles();
      const state = usePlayer.getState();
      const next: Record<string, DownloadedTrack> = { ...state.downloads };
      let changed = false;
      for (const file of files) {
        const slug = file.filename.split("--")[0];
        if (!slug) continue;
        const existing = next[slug];
        if (!existing) continue;
        if (existing.path !== file.path || existing.sizeBytes !== file.sizeBytes) {
          next[slug] = { ...existing, path: file.path, sizeBytes: file.sizeBytes, filename: file.filename };
          changed = true;
        }
      }
      // Drop entries whose files vanished from disk.
      const onDisk = new Set(files.map((f) => f.path));
      for (const slug of Object.keys(next)) {
        if (!onDisk.has(next[slug]!.path)) {
          delete next[slug];
          changed = true;
        }
      }
      if (changed) {
        usePlayer.setState({ downloads: next });
        const tracks = Object.values(next).map(trackFromDownload);
        if (tracks.length) addOnlineTracks(tracks);
      }
      notify("Downloads refreshed from disk.");
    } catch {
      notify("Could not list downloaded files.");
    } finally {
      setRefreshing(false);
    }
  };

  const remove = async (entry: DownloadedTrack) => {
    setBusySlug(entry.slug);
    try {
      await removeDownload(entry.slug);
      notify(`Removed “${entry.title}” from this device.`);
    } finally {
      setBusySlug("");
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <span className="eyebrow">OFFLINE LIBRARY</span>
          <h1>Downloads</h1>
          <p>
            Recordings saved on this device play without a connection.
            {signedInEmail ? "" : " Downloads need an IslamicLib account — sign in from the Account page."}
          </p>
        </div>
        <div className="page-head-actions">
          {isNativeDesktop && (
            <Button variant="ghost" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw size={15} className={refreshing ? "spin" : undefined} /> Refresh
            </Button>
          )}
        </div>
      </div>

      <div className="downloads-summary">
        <span><HardDrive size={16} /> {entries.length} recording{entries.length === 1 ? "" : "s"}</span>
        <span>{formatBytes(totalBytes)} on disk</span>
        {downloadingSlugs.length > 0 && <span><Download size={14} className="spin" /> {downloadingSlugs.length} downloading…</span>}
      </div>

      {entries.length > 0 && (
        <div className="toolbar">
          <div className="instant-search-bar">
            <Search size={15} className="instant-search-icon" aria-hidden />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search downloaded recordings by title, reciter, or album…"
              aria-label="Search downloaded recordings"
              className="instant-search-input"
            />
            <span className="instant-search-count">{visibleEntries.length} of {entries.length}</span>
            {searchQuery && (
              <button
                type="button"
                className="instant-search-clear"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <div className="empty-state">
          <Download size={26} />
          <h2>Nothing downloaded yet</h2>
          <p>Open a recording in the Online catalog and choose Download — only recordings the rights holders allow can be saved.</p>
          <Button onClick={() => usePlayer.getState().setPage("online")}>Browse the catalog</Button>
        </div>
      ) : visibleEntries.length === 0 ? (
        <div className="empty-state">
          <Download size={26} />
          <h2>No matching downloads</h2>
          <p>Try a different title, reciter, or album keyword.</p>
        </div>
      ) : (
        <div className="online-track-list">
          {visibleEntries.map((entry) => {
            const track = trackFromDownload(entry);
            return (
              <div key={entry.slug} className="online-track-row">
                <button
                  className="online-track-main"
                  onClick={() => {
                    addOnlineTracks([track]);
                    play(track.id);
                  }}
                >
                  <span className="downloaded-thumb"><Play size={15} fill="currentColor" /></span>
                  <span>
                    <b>{entry.title}</b>
                    <small>{entry.reciter} · {formatBytes(entry.sizeBytes)} · saved {new Date(entry.at).toLocaleDateString()}</small>
                  </span>
                </button>
                <span className="meta-chip"><Check size={12} /> Offline</span>
                <Button variant="ghost" size="sm" disabled={busySlug === entry.slug} onClick={() => void remove(entry)}>
                  <Trash2 size={14} /> Remove
                </Button>
              </div>
            );
          })}
        </div>
      )}
      <p className="online-count">Downloads live in the app's data folder and survive restarts. Removing a download deletes its file from disk.</p>
    </>
  );
}
