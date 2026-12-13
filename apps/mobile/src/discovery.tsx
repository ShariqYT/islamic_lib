import { useEffect, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { Artwork } from './artwork';
import type { DetailTarget } from './catalog-detail';

export type DiscoveryTrack = { id: string; slug: string; title: string; primaryArtist?: { name?: string }; artworkUrl?: string | null; downloadAllowed?: boolean };
type Release = { id: string; slug: string; title: string; releaseDate: string; trackCount: number; artist?: { name?: string } };
type Playlist = { id: string; title: string; description?: string; trackCount?: number; owner?: { name?: string }; tracks?: { track: DiscoveryTrack }[] };
type Feed = 'trending' | 'new-releases' | 'public-playlists';
async function load<T>(kind: Feed | 'playlist', page: number, id?: string): Promise<T> {
  if (isTauri()) return invoke<T>('catalog_discovery', { kind, page, id: id ?? null });
  const path = kind === 'playlist' ? `public-playlists/${encodeURIComponent(id ?? '')}` : kind;
  const response = await fetch(`https://islamiclib.vercel.app/api/catalog/${path}?page=${page}&limit=24`);
  if (!response.ok) throw new Error('Catalog unavailable');
  return response.json() as Promise<T>;
}
export function Discovery({ onPlay, onDownload, onOpen }: { onPlay: (track: DiscoveryTrack) => void; onDownload: (track: DiscoveryTrack) => void; onOpen: (target: DetailTarget) => void }) {
  const [feed, setFeed] = useState<Feed>('trending');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [items, setItems] = useState<(DiscoveryTrack | Release | Playlist)[]>([]);
  const [playlistId, setPlaylistId] = useState<string | null>(null);
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true; setLoading(true); setError(''); setItems([]); setPlaylist(null);
    const request = playlistId ? load<{ playlist: Playlist }>('playlist', 1, playlistId) : load<{ items: (DiscoveryTrack | Release | Playlist)[]; pages?: number }>(feed, page);
    void request.then((result) => { if (!active) return; if ('playlist' in result) setPlaylist(result.playlist); else { setItems(Array.isArray(result.items) ? result.items : []); setPages(result.pages ?? 1); } }).catch(() => { if (active) setError('Unable to load discovery. Check your connection and retry.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [feed, page, playlistId, retry]);
  const trackRow = (track: DiscoveryTrack) => <article className="track" key={track.id || track.slug}><Artwork url={track.artworkUrl}/><button className="track-play" onClick={() => onOpen({ kind: 'track', slug: track.slug })}><span className="track-text"><strong>{track.title}</strong><small>{track.primaryArtist?.name || 'IslamicLib'}</small></span></button>{track.downloadAllowed && <button className="text-button" onClick={() => onDownload(track)}>Download</button>}<button className="text-button" onClick={() => onPlay(track)}>Play</button></article>;
  return <section aria-label="Discover"><div className="discovery-tabs">{([['trending', 'Trending'], ['new-releases', 'New releases'], ['public-playlists', 'Playlists']] as const).map(([id, label]) => <button className="text-button" aria-pressed={feed === id && !playlistId} key={id} onClick={() => { setFeed(id); setPage(1); setPlaylistId(null); }}>{label}</button>)}</div>{playlistId && <button className="text-button" onClick={() => setPlaylistId(null)}>All playlists</button>}{loading && <p role="status">Loading…</p>}{error && <p role="alert">{error} <button className="text-button" onClick={() => setRetry((value) => value + 1)}>Retry</button></p>}{playlist && <><h3>{playlist.title}</h3>{playlist.description && <p>{playlist.description}</p>}{(playlist.tracks ?? []).map(({ track }) => trackRow(track))}</>}{!playlistId && <>{!loading && !error && items.length === 0 && <p className="footnote">Nothing to show yet.</p>}{feed === 'trending' && items.map((item) => trackRow(item as DiscoveryTrack))}{feed === 'new-releases' && items.map((item) => { const release = item as Release; return <button className="discovery-row" key={release.id} onClick={() => onOpen({ kind: 'album', slug: release.slug })}><strong>{release.title}</strong><small>{release.artist?.name} · {release.trackCount} recordings</small></button>; })}{feed === 'public-playlists' && items.map((item) => { const entry = item as Playlist; return <button className="discovery-row" key={entry.id} onClick={() => setPlaylistId(entry.id)}><strong>{entry.title}</strong><small>{entry.owner?.name || 'Community'} · {entry.trackCount ?? 0} recordings</small></button>; })}{pages > 1 && <div className="discovery-tabs"><button className="text-button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="text-button" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></div>}</>}</section>;
}
