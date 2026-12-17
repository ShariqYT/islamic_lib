import { useEffect, useRef, useState } from 'react';
import { convertFileSrc } from '@tauri-apps/api/core';
import { ArrowUpRight, Music2, Play, Search, X } from 'lucide-react';
import { Artwork } from './artwork';
import { useDialogFocus } from './use-dialog-focus';
import type { LocalRecording } from './library';
import { recordingTitle } from './library-browse';

type Destination = { id: string; label: string };
export function CommandPalette({ open, destinations, tracks, onClose, onNavigate, onPlay }: { open: boolean; destinations: Destination[]; tracks: LocalRecording[]; onClose: () => void; onNavigate: (id: string) => void; onPlay: (track: LocalRecording) => void }) {
  const ref = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(12);
  useDialogFocus(open, ref);
  useEffect(() => { if (open) { setQuery(''); setLimit(12); } }, [open]);
  if (!open) return null;
  const term = query.trim().toLocaleLowerCase();
  const pages = destinations.filter((item) => item.label.toLocaleLowerCase().includes(term));
  const results = term ? tracks.filter((track) => [track.title, track.name, track.artist, track.album].some((value) => value?.toLocaleLowerCase().includes(term))) : [];
  return <div className="command-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="command-dialog" ref={ref} role="dialog" aria-modal="true" aria-label="Search and navigate" tabIndex={-1} onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}>
    <header><Search size={20}/><input ref={input} autoFocus value={query} onChange={(event) => { setQuery(event.target.value); setLimit(12); }} aria-label="Search pages and recordings" placeholder="Search pages and recordings"/>{query && <button className="command-clear" onClick={() => { setQuery(''); setLimit(12); input.current?.focus(); }} aria-label="Clear search"><X size={16}/></button>}<button className="icon-button" onClick={onClose} aria-label="Close search"><X size={18}/></button></header>
    <div className="command-results">{pages.length > 0 && <section className="command-group"><div className="command-heading"><p className="eyebrow">PAGES</p><span>{pages.length}</span></div>{pages.map((item) => <button className="command-page" key={item.id} onClick={() => { onClose(); onNavigate(item.id); }}><span>{item.label}</span><ArrowUpRight size={16}/></button>)}</section>}
    {results.length > 0 && <section className="command-group"><div className="command-heading"><p className="eyebrow">RECORDINGS</p><span>{results.length}</span></div>{results.slice(0, limit).map((track) => <button className="command-recording" key={track.id} onClick={() => { onClose(); onPlay(track); }}><Artwork file={track.blob} localSource={track.artworkPath ? convertFileSrc(track.artworkPath) : null}/><span className="command-recording-copy"><strong>{recordingTitle(track)}</strong><small>{track.artist || 'On this device'}</small></span><Play size={16} className="command-play"/></button>)}{results.length > limit && <button className="command-more" onClick={() => setLimit((old) => old + 12)}>Show more recordings ({results.length - limit} remaining)</button>}</section>}
    {!pages.length && !results.length && <div className="command-empty" role="status"><span><Music2 size={21}/></span><strong>No results found</strong><p>Try another title, artist, album or page.</p></div>}</div>
  </section></div>;
}
