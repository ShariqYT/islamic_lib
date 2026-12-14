import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { convertFileSrc } from '@tauri-apps/api/core';
import { ArrowLeft, Heart, Play, Search } from 'lucide-react';
import { Artwork } from './artwork';
import { recordingTitle } from './library-browse';
import type { LocalPlaylist, LocalRecording } from './library';
import { TrackOptions } from './track-options';

type Collection = 'albums' | 'reciters' | 'favorites' | 'recent';
export function Collections({ kind, tracks, recent, playlists, onPlay, onQueue, onFavorite, onPlaylist, onAddToPlaylist, initialGroup = null }: { kind: Collection; initialGroup?: string | null; tracks: LocalRecording[]; recent: string[]; playlists: LocalPlaylist[]; onPlay: (track: LocalRecording) => void; onQueue: (track: LocalRecording) => void; onFavorite: (track: LocalRecording) => void; onPlaylist: (track: LocalRecording, playlist: LocalPlaylist) => void; onAddToPlaylist: (track: LocalRecording) => void }) {
  const motionDisabled = Boolean(useReducedMotion()) || (typeof document !== 'undefined' && document.documentElement.dataset.power === 'power-saver');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(initialGroup);
  useEffect(() => { if (!selected) return; const onBack = (event: Event) => { event.preventDefault(); setSelected(null); }; window.addEventListener('islamiclib-back', onBack); return () => window.removeEventListener('islamiclib-back', onBack); }, [selected]);
  const names = { albums: 'Albums', reciters: 'Reciters', favorites: 'Favorites', recent: 'Recently played' };
  const grouping = kind === 'albums' || kind === 'reciters';
  const items = useMemo(() => {
    const list = kind === 'recent' ? recent.flatMap((id) => { const track = tracks.find((item) => item.id === id); return track ? [track] : []; }) : kind === 'favorites' ? tracks.filter((track) => track.favorite) : tracks;
    const key = query.trim().toLocaleLowerCase();
    return list.filter((track) => !key || [recordingTitle(track), track.artist, track.album].some((value) => value?.toLocaleLowerCase().includes(key)));
  }, [tracks, recent, kind, query]);
  const groupName = (track: LocalRecording) => (kind === 'albums' ? track.album : track.artist)?.trim() || (kind === 'albums' ? 'Unknown album' : 'Unknown reciter');
  const groups = useMemo(() => { const map = new Map<string, LocalRecording[]>(); if (grouping) for (const track of items) { const name = groupName(track); map.set(name, [...(map.get(name) ?? []), track]); } return [...map].sort(([a], [b]) => a.localeCompare(b)); }, [items, kind]);
  const visible = grouping ? (groups.find(([name]) => name === selected)?.[1] ?? []) : items;
  return <section className={`collection-page${selected ? ' collection-detail' : ''}`}><div className="page-title"><p className="eyebrow">YOUR COLLECTION</p><h1 title={selected || names[kind]}>{selected || names[kind]}</h1><p>{selected ? names[kind] : 'Your recordings, saved on this device.'}</p></div>
    {selected && <button className="back" onClick={() => setSelected(null)}><ArrowLeft size={18}/> All {names[kind].toLowerCase()}</button>}
    <label className="search"><Search size={18}/><input aria-label={`Search ${names[kind].toLowerCase()}`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${names[kind].toLowerCase()}`}/></label>
    {grouping && !selected ? <div className="collection-groups">{groups.map(([name, entries]) => <button key={name} className="collection-group" onClick={() => setSelected(name)}><Artwork file={entries[0]?.blob} localSource={entries[0]?.artworkPath ? convertFileSrc(entries[0]!.artworkPath!) : null}/><span><strong>{name}</strong><small>{entries.length} {entries.length === 1 ? 'recording' : 'recordings'}</small></span></button>)}{!groups.length && <p className="empty">No matching collections.</p>}</div> : <div className="track-list collection-recordings"><AnimatePresence initial={false} mode="popLayout">{visible.map((track) => <motion.div key={track.id} layout={!motionDisabled} initial={false} exit={motionDisabled ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: .93, transition: { duration: .2 } }} transition={{ layout: { duration: motionDisabled ? 0 : .3 } }}><TrackOptions stacked onPlaylistOpen={() => onAddToPlaylist(track)} track={{ id: track.id, slug: '', title: recordingTitle(track), primaryArtist: { name: track.artist || 'On this device' } }} onPlay={() => onPlay(track)} onQueue={() => onQueue(track)} onDownload={() => {}} onFavorite={() => onFavorite(track)} favorite={track.favorite} reportAvailable={false} playlists={playlists.map((playlist) => ({ id: playlist.id, title: playlist.name }))} onPlaylist={(id) => { const playlist = playlists.find((item) => item.id === id); if (playlist) onPlaylist(track, playlist); }}><article className="track"><button className="track-play" onClick={() => onPlay(track)}><Artwork file={track.blob} localSource={track.artworkPath ? convertFileSrc(track.artworkPath) : null}/><span className="track-text"><strong>{recordingTitle(track)}</strong><small>{track.artist || 'On this device'}{track.album ? ` · ${track.album}` : ''}</small></span></button><button className="row-action" aria-label={`Play ${recordingTitle(track)}`} onClick={() => onPlay(track)}><Play size={18}/></button><button className="row-action" aria-label={track.favorite ? `Remove ${recordingTitle(track)} from favorites` : `Add ${recordingTitle(track)} to favorites`} aria-pressed={track.favorite} onClick={() => onFavorite(track)}><Heart size={18} fill={track.favorite ? 'currentColor' : 'none'}/></button></article></TrackOptions></motion.div>)}</AnimatePresence>{!visible.length && <p className="empty">No recordings found.</p>}</div>}
  </section>;
}
