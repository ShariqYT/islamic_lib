import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MoreVertical, Play, ListMusic, Download, ExternalLink, Flag, Copy, Heart } from 'lucide-react';
import type { DiscoveryTrack } from './discovery';
import { CopyrightReport } from './support-panel';

export function TrackOptions({ track, onPlay, onQueue, onDownload, onOpen, onFavorite, favorite, reportAvailable = true, playlists, onPlaylist, onPlayNext, children }: { track: DiscoveryTrack; onPlay: (track: DiscoveryTrack) => void; onQueue: (track: DiscoveryTrack) => void; onDownload: (track: DiscoveryTrack) => void; onOpen?: () => void; onFavorite?: () => void; favorite?: boolean; reportAvailable?: boolean; playlists?: { id: string; title: string }[]; onPlaylist?: (id: string) => void; onPlayNext?: () => void; children: ReactNode }) {
  const reduced = Boolean(useReducedMotion()) || (typeof document !== 'undefined' && document.documentElement.dataset.power === 'power-saver');
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState(false);
  const [choosingPlaylist, setChoosingPlaylist] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const held = useRef(false);
  const cancel = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  useEffect(() => () => cancel(), []);
  useEffect(() => { if (!open && !report) return; const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); setReport(false); } }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [open, report]);
  const action = (fn: () => void) => { setOpen(false); fn(); };
  return <>
    <div className="track-options-row" onContextMenu={(event) => { event.preventDefault(); setOpen(true); }} onPointerDown={(event) => { if (event.pointerType === 'mouse' || (event.target as Element).closest('.track-more')) return; cancel(); held.current = false; origin.current = { x: event.clientX, y: event.clientY }; timer.current = setTimeout(() => { held.current = true; setOpen(true); }, 550); }} onPointerMove={(event) => { if (Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y) > 10) cancel(); }} onPointerUp={cancel} onPointerCancel={cancel} onClickCapture={(event) => { if (held.current) { event.preventDefault(); event.stopPropagation(); held.current = false; } }}>
      {children}<button type="button" className="track-more" aria-label={`More options for ${track.title}`} aria-haspopup="dialog" onClick={() => setOpen(true)}><MoreVertical size={20}/></button>
    </div>
    <AnimatePresence>{open && <motion.div key="options" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none' }} transition={{ duration: reduced ? 0 : .2 }} className="track-options-backdrop" onClick={() => setOpen(false)}><motion.div initial={reduced ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : 12 }} transition={{ duration: reduced ? 0 : .22 }} className="track-options-dialog" role="dialog" aria-modal="true" aria-label={`Options for ${track.title}`} onClick={(event) => event.stopPropagation()}><header><strong>{track.title}</strong><button className="text-button" onClick={() => setOpen(false)}>Close</button></header>
      <button onClick={() => action(() => onPlay(track))}><Play size={18}/> Play now</button><button onClick={() => action(() => onQueue(track))}><ListMusic size={18}/> Add to queue</button>{onPlayNext && <button onClick={() => action(onPlayNext)}><ListMusic size={18}/> Play next</button>}{onPlaylist && <><button onClick={() => setChoosingPlaylist(!choosingPlaylist)} aria-expanded={choosingPlaylist}><ListMusic size={18}/> Add to playlist</button>{choosingPlaylist && <div className="track-playlist-choices">{playlists?.length ? playlists.map((playlist) => <button key={playlist.id} onClick={() => action(() => { onPlaylist(playlist.id); setChoosingPlaylist(false); })}>{playlist.title}</button>) : <p className="footnote">Create a local playlist first.</p>}</div>}</>}{onOpen && <button onClick={() => action(onOpen)}><ExternalLink size={18}/> View recording details</button>}{onFavorite && <button onClick={() => action(onFavorite)}><Heart size={18}/> {favorite ? 'Remove from favorites' : 'Add to favorites'}</button>}{track.downloadAllowed && <button onClick={() => action(() => onDownload(track))}><Download size={18}/> Download</button>}<button onClick={() => action(() => { void navigator.clipboard?.writeText(`${track.title} — ${track.primaryArtist?.name || 'IslamicLib'}`); })}><Copy size={18}/> Copy title and artist</button>{reportAvailable && /^[a-f\d]{24}$/i.test(track.id) && <button onClick={() => action(() => setReport(true))}><Flag size={18}/> Report copyright</button>}</motion.div></motion.div>}</AnimatePresence>
    <AnimatePresence>{report && <motion.div key="report" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none' }} transition={{ duration: reduced ? 0 : .2 }}><CopyrightReport trackId={track.id} title={track.title} onClose={() => setReport(false)}/></motion.div>}</AnimatePresence>
  </>;
}
