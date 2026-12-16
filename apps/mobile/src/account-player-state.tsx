import { audioTitle } from './audio-title';
import { ListMusic, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { Artwork } from './artwork';
import type { DiscoveryTrack } from './discovery';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

export type SavedState = { queue: DiscoveryTrack[]; currentIndex: number; positionSeconds: number; updatedAt: number };
export function parseSavedState(value: unknown): SavedState | null {
  if (!value || typeof value !== 'object' || !('state' in value)) throw Error('Invalid response');
  const state: unknown = value.state;
  if (state === null) return null;
  if (!state || typeof state !== 'object' || !('queue' in state) || !Array.isArray(state.queue) || state.queue.length > 500 || !('currentIndex' in state) || !Number.isInteger(state.currentIndex) || !('positionSeconds' in state) || typeof state.positionSeconds !== 'number' || !Number.isFinite(state.positionSeconds) || state.positionSeconds < 0 || !('updatedAt' in state) || typeof state.updatedAt !== 'number' || !Number.isFinite(state.updatedAt)) throw Error('Invalid response');
  const queue = state.queue.map((item: unknown) => {
    if (!item || typeof item !== 'object' || !('id' in item) || typeof item.id !== 'string' || !('slug' in item) || typeof item.slug !== 'string' || !('title' in item) || typeof item.title !== 'string') throw Error('Invalid track');
    const track = item as DiscoveryTrack;
    return { id: track.id, slug: track.slug, title: track.title, primaryArtist: typeof track.primaryArtist?.name === 'string' ? { name: track.primaryArtist.name } : undefined, artworkUrl: typeof track.artworkUrl === 'string' ? track.artworkUrl : null };
  });
  return { queue, currentIndex: state.currentIndex as number, positionSeconds: state.positionSeconds, updatedAt: state.updatedAt };
}
export function AccountPlayerState({ onPlay, onRestore }: { onPlay: (track: DiscoveryTrack) => void; onRestore: (state: SavedState) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [state, setState] = useState<SavedState | null>(null);
  const [error, setError] = useState('');
  const [restoring, setRestoring] = useState(false);
  async function restore() { if (!state || !state.queue[state.currentIndex]) return; setRestoring(true); setError(''); try { await onRestore(state); } catch { setError('Could not restore playback. Check your connection and try again.'); } finally { setRestoring(false); } }
  async function refresh() {
    setLoading(true); setError('');
    try { setState(parseSavedState(await invoke('account_player_state'))); setLoaded(true); }
    catch { setError('Could not load the saved queue. Check your connection or sign in again.'); }
    finally { setLoading(false); }
  }
  function toggle() { if (!open && !loaded && !loading) void refresh(); setOpen(!open); }
  return <LocalizedTree language={useMobileLanguage()}><section aria-label="Account player queue"><button className="wide-action" onClick={toggle} aria-expanded={open}><ListMusic size={18} aria-hidden="true"/><span>Saved account queue<small>View the queue saved by another device</small></span><ChevronDown className="account-chevron" size={18}/></button>{open && <><p className="footnote">Restore replaces the current queue and resumes the saved recording at its saved position. Individual Play buttons start from the beginning.</p><button className="text-button" disabled={loading} onClick={() => void refresh()}>Refresh</button>{loading && <p role="status">Loading saved queue…</p>}{error && <p role="alert">{error}</p>}{loaded && !state && <p className="footnote">No saved player state.</p>}{state && <>{state.queue[state.currentIndex] && <button className="primary" disabled={loading || restoring} onClick={() => void restore()}>{restoring ? 'Restoring…' : 'Restore queue and position'}</button>}{state.queue.length === 0 && <p className="footnote">The saved queue is empty.</p>}{state.queue.map((track, index) => <article className="track" key={`${track.id}-${index}`}><Artwork url={track.artworkUrl}/><span className="track-text"><strong>{audioTitle(track.title)}</strong><small>{index === state.currentIndex ? `Last selected · ${Math.floor(state.positionSeconds / 60)}:${String(Math.floor(state.positionSeconds % 60)).padStart(2, '0')}` : track.primaryArtist?.name || 'IslamicLib'}</small></span><button className="text-button" onClick={() => onPlay(track)}>Play</button></article>)}</>}</>}</section></LocalizedTree>;
}
