import { useEffect, useMemo, useState } from "react";
import { Check, Download, HardDrive, Play, RefreshCw, Search, Trash2, X } from "lucide-react";
import { usePlayer } from "../stores/player";
import { Button } from "../components/ui/button";
import { Select } from "../components/ui/select";
import { Artwork } from "../components/Artwork";
import { ArtworkStack } from "../components/ArtworkStack";
import { formatBytes, removeDownload, trackFromDownload } from "../services/downloads";
import { listDownloadedFiles, notify } from "../services/api";
import { isNativeDesktop } from "../services/adapters";
import { matchesSearchQuery } from "../lib/format";
import type { DownloadedTrack } from "../types";

export function DownloadsPage() {
  const signedInEmail = usePlayer((s) => s.signedInEmail);
  const downloads = usePlayer((s) => s.downloads);
  const syncedDownloadRefs = usePlayer((s) => s.syncedDownloadRefs);
  const trackSnapshots = usePlayer((s) => s.trackSnapshots);
  const downloadingSlugs = usePlayer((s) => s.downloadingSlugs);
  const addOnlineTracks = usePlayer((s) => s.addOnlineTracks);
  const play = usePlayer((s) => s.play);
  const [busySlug, setBusySlug] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [confirmSlug, setConfirmSlug] = useState<string | null>(null);

  const entries = useMemo(
    () => Object.values(downloads).sort((a, b) => b.at - a.at),
    [downloads],
  );
  const visibleEntries = useMemo(() => {
    const filtered = searchQuery.trim() ? entries.filter((e) => matchesSearchQuery([e.title, e.reciter, e.album, e.filename], searchQuery)) : [...entries];
    if (sort === "title") filtered.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }));
    if (sort === "size") filtered.sort((a, b) => b.sizeBytes - a.sizeBytes);
    return filtered;
  }, [entries, searchQuery, sort]);
  const start = (list: DownloadedTrack[], first = 0) => {
    const queue = list.map(trackFromDownload);
    if (!queue[first]) return;
    addOnlineTracks(queue);
    play(queue[first]!.id, queue.map((track) => track.id));
  };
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
      setConfirmSlug(null);
    } finally {
      setBusySlug("");
    }
  };

  return (
    <div className="albums-page downloads-page">
      <div className="page-head"><div><span className="eyebrow">OFFLINE LIBRARY</span><h1>Downloads</h1><p>Recordings saved on this device play without a connection.</p></div><div className="page-head-actions">{isNativeDesktop && <Button variant="ghost" onClick={() => void refresh()} disabled={refreshing}><RefreshCw size={15} className={refreshing ? "spin" : undefined}/> Refresh</Button>}</div></div>
      <section className="favorites-hero downloads-hero" aria-label="Downloads summary">
        <div className="favorites-hero-art" aria-hidden="true">{entries.length ? <ArtworkStack tracks={entries.map(trackFromDownload)}/> : <HardDrive size={38}/>}<span><Download size={16}/></span></div>
        <div className="favorites-hero-copy"><span className="eyebrow">SAVED ON THIS DEVICE</span><h2>Ready for offline listening.</h2><p>Your downloaded recordings, together in one place.</p>
          <div className="album-detail-meta"><span>{entries.length} {entries.length === 1 ? "recording" : "recordings"}</span><span>{formatBytes(totalBytes)} on disk</span>{downloadingSlugs.length > 0 && <span role="status">{downloadingSlugs.length} downloading…</span>}</div>
          <div className="album-detail-actions"><button type="button" className="btn btn-primary" disabled={!entries.length} onClick={() => start(entries)}><Play size={15} fill="currentColor"/> Play all</button><button type="button" className="btn btn-ghost" onClick={() => usePlayer.getState().setPage("online")}>Browse catalog</button></div>
        </div>
      </section>
      {!signedInEmail && <p className="downloads-notice">An IslamicLib account is needed to download new recordings. <button type="button" onClick={() => usePlayer.getState().setPage("account")}>Go to Account</button></p>}
      <div className="album-section-heading"><div><span className="eyebrow">OFFLINE LIBRARY</span><h3>{searchQuery.trim() ? "Matching downloads" : "Downloaded recordings"}</h3></div><span>{visibleEntries.length} {visibleEntries.length === 1 ? "recording" : "recordings"}</span></div>
      {entries.length > 0 && <div className="toolbar album-toolbar"><div className="instant-search-bar"><Search size={15} className="instant-search-icon" aria-hidden/><input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search title, reciter, album or filename…" aria-label="Search downloaded recordings" className="instant-search-input"/><span className="instant-search-count">{visibleEntries.length} of {entries.length}</span>{searchQuery && <button type="button" className="instant-search-clear" onClick={() => setSearchQuery("")} aria-label="Clear search"><X size={14}/></button>}</div><Select ariaLabel="Sort downloads" value={sort} onValueChange={setSort} options={[{value:"newest",label:"Order: Newest"},{value:"title",label:"Sort: Title"},{value:"size",label:"Sort: File size"}]}/></div>}
      {entries.length === 0 ? <div className="empty-state album-empty downloads-empty" role="status"><Download size={24}/><h2>Nothing downloaded yet</h2><p>Find an eligible recording in the Online catalog and choose Download to save it for offline listening.</p><Button onClick={() => usePlayer.getState().setPage("online")}>Browse the catalog</Button></div> : visibleEntries.length === 0 ? <div className="empty-state album-empty downloads-empty" role="status"><Search size={24}/><h2>No matching downloads</h2><p>Try a different title, reciter, album or filename.</p><Button variant="ghost" onClick={() => setSearchQuery("")}>Clear search</Button></div> : <>
        {searchQuery.trim() && <p className="album-filter-hint">Play all includes every download; selecting a recording plays the filtered list.</p>}
        <div className="downloads-list">{visibleEntries.map((entry, index) => {
          const track = trackFromDownload(entry);
          return <div className="downloads-item" key={entry.slug}><div className="online-track-row downloads-row"><button type="button" className="online-track-main" onClick={() => start(visibleEntries, index)} aria-label={`Play ${entry.title}`}><span className="downloads-art"><Artwork track={track} size="small"/></span><span className="downloads-copy"><b>{entry.title}</b><small>{entry.reciter} · {entry.album}</small><small>{formatBytes(entry.sizeBytes)} · saved {new Date(entry.at).toLocaleDateString()}</small></span></button><span className="meta-chip downloads-offline"><Check size={12}/> Offline</span><Button variant="ghost" size="sm" disabled={busySlug === entry.slug} onClick={() => setConfirmSlug(entry.slug)}><Trash2 size={14}/> Remove</Button></div>
          {confirmSlug === entry.slug && <div className="downloads-confirm" role="group" aria-label={`Remove ${entry.title} download`}><span>Remove this download? Its file will be deleted from this device, and it will be removed from your library, queue and favorites.</span><Button variant="ghost" size="sm" disabled={busySlug === entry.slug} onClick={() => setConfirmSlug(null)}>Cancel</Button><Button size="sm" disabled={busySlug === entry.slug} onClick={() => void remove(entry)}>{busySlug === entry.slug ? "Removing…" : "Remove download"}</Button></div>}</div>;
        })}</div></>}
      {signedInEmail && syncedDownloadRefs.some((item) => !downloads[item.slug]) && <section className="downloads-synced" aria-label="Downloads from other devices">
        <div className="album-section-heading"><div><span className="eyebrow">SYNCED REFERENCES</span><h3>Downloaded on another device</h3></div></div>
        <p className="downloads-notice">These are account references, not offline files on this device. Open the catalog to download again if available.</p>
        <div className="downloads-list">{syncedDownloadRefs.filter((item) => !downloads[item.slug]).map((item) => {
          const snapshot = Object.values(trackSnapshots).find((entry) => entry.onlineId === item.onlineId);
          return <div className="online-track-row downloads-row" key={item.onlineId}><div className="downloads-copy"><b>{snapshot?.title ?? item.slug}</b><small>Not downloaded on this device</small></div><Button variant="ghost" size="sm" onClick={() => { usePlayer.getState().setPage("online"); window.dispatchEvent(new CustomEvent("nl-open-track", { detail: item.slug })); }}>Open catalog</Button></div>;
        })}</div>
      </section>}
      <p className="online-count downloads-footnote">Downloads are stored in the app's data folder and remain after restarts. Removing a download deletes its file from disk and removes it from your library, queue and favorites.</p>
    </div>
  );
}
