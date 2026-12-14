import { audioTitle } from './audio-title';
import { ChevronDown } from 'lucide-react';
import { confirmAction, notify } from './feedback';
import { AnimatedNumber } from './animated-number';
import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Artwork } from './artwork';
import { ListMusic, Play, Trash2 } from 'lucide-react';
import type { DiscoveryTrack } from './discovery';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

type Playlist = { id: string; title: string; trackCount: number; tracks?: { track: DiscoveryTrack }[] };
type Result = { items?: Playlist[]; pages?: number; total?: number; playlist?: Playlist };
async function request(action: string, page = 1, playlistId?: string, trackId?: string, title?: string) {
  return invoke<Result>('account_playlists', { action, page, playlistId: playlistId ?? null, trackId: trackId ?? null, title: title ?? null });
}
export function AccountPlaylists({ onPlay, addTrack }: { onPlay: (track: DiscoveryTrack) => void; addTrack: DiscoveryTrack | null }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState<number | null>(null);
  const [list, setList] = useState<Playlist[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<Playlist | null>(null);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!open) return;
    let active = true; setBusy(true); setError(''); setDetail(null);
    void request(selected ? 'get' : 'list', page, selected ?? undefined).then((data) => {
      if (!active) return;
      if (selected) { if (!data.playlist) throw Error(); setDetail(data.playlist); }
      else { if (!Array.isArray(data.items)) throw Error(); setList(data.items); setPages(Math.max(1, data.pages || 1)); setTotal(typeof data.total === 'number' && Number.isFinite(data.total) && data.total >= 0 ? data.total : null); }
    }).catch(() => { if (active) { if (!selected) setTotal(null); setError('Could not load account playlists. Sign in again if your session expired.'); } }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [open, page, selected, refresh]);
  async function action(name: string, playlistId?: string, trackId?: string, playlistTitle?: string) {
    setBusy(true); setError('');
    if (name === 'create' || name === 'delete') setTotal(null);
    try { await request(name, 1, playlistId, trackId, playlistTitle); if (name === 'delete') setSelected(null); if (name === 'create') setTitle(''); setRefresh((value) => value + 1); notify('Account playlist updated.'); }
    catch { setError('Could not update account playlists.'); notify('Could not update account playlists.', 'error'); }
    finally { setBusy(false); }
  }
  return <LocalizedTree language={useMobileLanguage()}><section><button className="wide-action" onClick={() => setOpen(!open)} aria-expanded={open}><ListMusic size={18} aria-hidden="true"/><span>Account playlists{total !== null && <> · <AnimatedNumber value={total}/></>}<small>Synced to your IslamicLib account</small></span><ChevronDown className="account-chevron" size={18}/></button>{open && <>{busy && <p role="status">Loading…</p>}{error && <p role="alert">{error} <button className="text-button" onClick={() => setRefresh((value) => value + 1)}>Retry</button></p>}{selected ? <><button className="text-button" onClick={() => setSelected(null)}>All playlists</button>{detail && <><h3>{detail.title}</h3>{addTrack && <button className="text-button" disabled={busy} onClick={() => void action('add', detail.id, addTrack.id)}>Add current catalog recording: {addTrack.title}</button>}<button className="text-button" disabled={busy} onClick={() => { void confirmAction(`Delete “${detail.title}”?`).then((confirmed) => { if (confirmed) void action('delete', detail.id); }); }}>Delete playlist</button>{(detail.tracks ?? []).map(({ track }) => <article className="track" key={track.id}><Artwork url={track.artworkUrl}/><span className="track-text"><strong>{audioTitle(track.title)}</strong><small>{track.primaryArtist?.name || 'IslamicLib'}</small></span><button className="row-action" aria-label={`Play ${audioTitle(track.title)}`} onClick={() => onPlay(track)}><Play size={18}/></button><button className="row-action" aria-label={`Remove ${audioTitle(track.title)} from playlist`} disabled={busy} onClick={() => void action('remove', detail.id, track.id)}><Trash2 size={18}/></button></article>)}</>}</> : <><form className="search" onSubmit={(event) => { event.preventDefault(); if (title.trim()) void action('create', undefined, undefined, title); }}><input aria-label="Account playlist name" maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="New playlist name"/><button disabled={busy}>Create</button></form>{list.map((item) => <button className="discovery-row" key={item.id} onClick={() => setSelected(item.id)}><strong>{item.title}</strong><small>{item.trackCount} recordings</small></button>)}{(pages > 1 || page > 1) && <div className="discovery-tabs"><button className="text-button" disabled={page <= 1 || busy} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="text-button" disabled={page >= pages || busy} onClick={() => setPage(page + 1)}>Next</button></div>}</>}</>}</section></LocalizedTree>;
}
