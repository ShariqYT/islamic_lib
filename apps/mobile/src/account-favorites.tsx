import { audioTitle } from './audio-title';
import { ChevronDown } from 'lucide-react';
import { notify } from './feedback';
import { AnimatedNumber } from './animated-number';
import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Artwork } from './artwork';
import { Heart, Play } from 'lucide-react';
import type { DiscoveryTrack } from './discovery';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

type FavoritePage = { items: { track: DiscoveryTrack }[]; pages: number; total?: number };
export function AccountFavorites({ onPlay, version }: { onPlay: (track: DiscoveryTrack) => void; version: number }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState<number | null>(null);
  const [items, setItems] = useState<DiscoveryTrack[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setTotal(null); }, [version]);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true); setError('');
    void invoke<FavoritePage>('account_favorites', { page }).then((result) => {
      if (!active) return;
      if (!Array.isArray(result.items)) throw Error('Invalid favorites response');
      setItems(result.items.map((item) => item.track).filter(Boolean)); setPages(Math.max(1, result.pages || 1)); setTotal(typeof result.total === 'number' && Number.isFinite(result.total) && result.total >= 0 ? result.total : null);
    }).catch(() => { if (active) { setTotal(null); setError('Could not load account favorites. Sign in again if your session expired.'); } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, page, retry, version]);
  async function remove(track: DiscoveryTrack) {
    setBusy(true); setError('');
    try { await invoke('account_favorite', { trackId: track.id, favorite: false }); setRetry((value) => value + 1); notify('Removed from account favorites.'); }
    catch { setError('Could not remove this favorite.'); notify('Could not remove this favorite.', 'error'); }
    finally { setBusy(false); }
  }
  return <LocalizedTree language={useMobileLanguage()}><section><button className="wide-action" onClick={() => setOpen(!open)} aria-expanded={open}><Heart size={18} aria-hidden="true"/><span>Account favorites{total !== null && <> · <AnimatedNumber value={total}/></>}<small>Saved to your IslamicLib account</small></span><ChevronDown className="account-chevron" size={18}/></button>{open && <>{loading && <p role="status">Loading favorites…</p>}{error && <p role="alert">{error} <button className="text-button" onClick={() => setRetry((value) => value + 1)}>Retry</button></p>}{!loading && !error && items.length === 0 && <p className="footnote">No favorites on this page.</p>}{items.map((track) => <article className="track" key={track.id}><Artwork url={track.artworkUrl}/><span className="track-text"><strong>{audioTitle(track.title)}</strong><small>{track.primaryArtist?.name || 'IslamicLib'}</small></span><button className="row-action" aria-label={`Play ${audioTitle(track.title)}`} onClick={() => onPlay(track)}><Play size={18}/></button><button className="row-action" aria-label={`Remove ${audioTitle(track.title)} from favorites`} disabled={busy} onClick={() => void remove(track)}><Heart size={18} fill="currentColor"/></button></article>)}{(pages > 1 || page > 1) && <div className="discovery-tabs"><button className="text-button" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="text-button" disabled={page >= pages || loading} onClick={() => setPage(page + 1)}>Next</button></div>}</>}</section></LocalizedTree>;
}
