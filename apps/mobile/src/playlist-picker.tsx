import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ListMusic, Plus, X } from 'lucide-react';
import type { LocalPlaylist } from './library';
import { useDialogFocus } from './use-dialog-focus';

export function PlaylistPicker({ playlists, count, onClose, onSelect, onCreate }: { playlists: LocalPlaylist[]; count: number; onClose: () => void; onSelect: (id: string) => Promise<void>; onCreate: (name: string) => Promise<void> }) {
  const ref = useRef<HTMLElement>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useDialogFocus(true, ref);
  useEffect(() => { const app = document.querySelector<HTMLElement>('.app'); const previous = app?.inert; if (app) app.inert = true; return () => { if (app) app.inert = Boolean(previous); }; }, []);
  useEffect(() => { const close = (event: Event) => { event.preventDefault(); if (!busy) onClose(); }; const key = (event: KeyboardEvent) => { if (event.key === 'Escape') close(event); }; window.addEventListener('islamiclib-back', close); window.addEventListener('keydown', key); return () => { window.removeEventListener('islamiclib-back', close); window.removeEventListener('keydown', key); }; }, [busy, onClose]);
  const perform = async (fn: () => Promise<void>) => { if (busy) return; setBusy(true); setError(''); try { await fn(); onClose(); } catch { setError('Could not save the playlist. Please try again.'); setBusy(false); } };
  return createPortal(<div className="playlist-picker-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}><section ref={ref} className="playlist-picker" role="dialog" aria-modal="true" aria-labelledby="playlist-picker-title" tabIndex={-1}><header><div><p className="eyebrow">YOUR COLLECTION</p><h2 id="playlist-picker-title">Add to playlist</h2><p>{count} {count === 1 ? 'recording' : 'recordings'} selected</p></div><button type="button" className="icon-button" aria-label="Close" disabled={busy} onClick={onClose}><X size={18}/></button></header><div className="playlist-picker-list">{playlists.map((playlist) => <button key={playlist.id} type="button" disabled={busy} onClick={() => void perform(() => onSelect(playlist.id))}><span className="playlist-picker-icon"><ListMusic size={18}/></span><span><strong>{playlist.name}</strong><small>{playlist.trackIds.length} {playlist.trackIds.length === 1 ? 'recording' : 'recordings'}</small></span><Plus size={18}/></button>)}{!playlists.length && <p className="footnote">Create a playlist to save these recordings together.</p>}</div><form onSubmit={(event) => { event.preventDefault(); const value = name.trim(); if (value) void perform(() => onCreate(value)); }}><label htmlFor="new-playlist-picker">New playlist</label><div><input id="new-playlist-picker" value={name} maxLength={80} placeholder="Playlist name" disabled={busy} onChange={(event) => setName(event.target.value)}/><button type="submit" disabled={busy || !name.trim()}>Create & add</button></div></form>{error && <p role="alert">{error}</p>}</section></div>, document.body);
}
