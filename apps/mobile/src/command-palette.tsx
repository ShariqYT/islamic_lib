import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useDialogFocus } from './use-dialog-focus';
import type { LocalRecording } from './library';
import { recordingTitle } from './library-browse';

type Destination = { id: string; label: string };
export function CommandPalette({ open, destinations, tracks, onClose, onNavigate, onPlay }: { open: boolean; destinations: Destination[]; tracks: LocalRecording[]; onClose: () => void; onNavigate: (id: string) => void; onPlay: (track: LocalRecording) => void }) {
  const ref = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  useDialogFocus(open, ref);
  useEffect(() => { if (open) setQuery(''); }, [open]);
  if (!open) return null;
  const term = query.trim().toLocaleLowerCase();
  const pages = destinations.filter((item) => item.label.toLocaleLowerCase().includes(term));
  const results = term ? tracks.filter((track) => [track.title, track.name, track.artist, track.album].some((value) => value?.toLocaleLowerCase().includes(term))).slice(0, 12) : [];
  return <div className="command-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="command-dialog" ref={ref} role="dialog" aria-modal="true" aria-label="Search and navigate" tabIndex={-1} onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}><header><Search size={20}/><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search pages and recordings" placeholder="Search pages and recordings"/><button className="icon-button" onClick={onClose} aria-label="Close search"><X size={18}/></button></header><div className="command-results"><p className="eyebrow">PAGES</p>{pages.map((item) => <button key={item.id} onClick={() => { onClose(); onNavigate(item.id); }}>{item.label}</button>)}{results.length > 0 && <><p className="eyebrow">RECORDINGS</p>{results.map((track) => <button key={track.id} onClick={() => { onClose(); onPlay(track); }}><strong>{recordingTitle(track)}</strong><small>{track.artist || 'On this device'}</small></button>)}</>}{!pages.length && !results.length && <p className="footnote">No results found.</p>}</div></section></div>;
}
