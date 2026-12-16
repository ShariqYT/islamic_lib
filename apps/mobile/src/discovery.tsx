import { audioTitle } from './audio-title';
import { MessageCard } from './message-card';
import { TrackOptions } from './track-options';
import { useEffect, useRef, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { Artwork } from './artwork';
import { CatalogCoverStack } from './catalog-cover-stack';
import { Download, ListMusic, Play, TrendingUp, Disc3, ArrowRight, ArrowLeft } from 'lucide-react';
import type { DetailTarget } from './catalog-detail';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';
import { cachedCatalogRequest, catalogCacheTtl } from './catalog-cache';
import { catalogDiscoveryQuery } from './catalog-discovery-query';

export type CatalogLyrics = { language?: string; translationLanguage?: string; lines?: { startMs: number; text: string; transliteration?: string; translation?: string }[]; unsyncedText?: string; unsyncedTranslation?: string };
export type DiscoveryTrack = { id: string; slug: string; title: string; primaryArtist?: { name?: string }; artworkUrl?: string | null; downloadAllowed?: boolean; lyrics?: CatalogLyrics | null };
type Release = { id: string; slug: string; title: string; releaseDate: string; trackCount: number; artist?: { name?: string } };
type Playlist = { id: string; title: string; description?: string; trackCount?: number; owner?: { name?: string }; tracks?: { track: DiscoveryTrack }[] };
type Feed = 'trending' | 'new-releases' | 'public-playlists';
async function load<T>(kind: Feed | 'playlist', page: number, id?: string, forceRefresh = false): Promise<T> {
  const cacheKey = kind === 'playlist' ? `playlist:${id ?? ''}` : `${kind}:page:${page}`;
  return cachedCatalogRequest(cacheKey, async () => {
    if (isTauri()) return invoke<T>('catalog_discovery', { kind, page, id: id ?? null });
    const path = kind === 'playlist' ? `public-playlists/${encodeURIComponent(id ?? '')}` : kind;
    const query = catalogDiscoveryQuery(kind, page);
    const response = await fetch(`https://islamiclib.vercel.app/api/catalog/${path}?${query}`);
    if (!response.ok) throw new Error('Catalog unavailable');
    return response.json() as Promise<T>;
  }, { ttlMs: kind === 'playlist' ? catalogCacheTtl.detail : catalogCacheTtl.discovery, forceRefresh });
}
export function Discovery({ onPlay, onDownload, onQueue, onOpen, retryRevision = 0, suppressError = false, onPlaylistViewChange }: { retryRevision?: number; suppressError?: boolean; onPlaylistViewChange?: (open: boolean) => void; onPlay: (track: DiscoveryTrack) => void; onDownload: (track: DiscoveryTrack) => void; onQueue: (track: DiscoveryTrack) => void; onOpen: (target: DetailTarget) => void }) {
  const [feed, setFeed] = useState<Feed>('trending');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [items, setItems] = useState<(DiscoveryTrack | Release | Playlist)[]>([]);
  const [playlistId, setPlaylistId] = useState<string | null>(null);
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const refreshRef = useRef({ retry, retryRevision });
  useEffect(() => { onPlaylistViewChange?.(Boolean(playlistId)); }, [playlistId, onPlaylistViewChange]);
  useEffect(() => {
    let active = true; setLoading(true); setError(''); setItems([]); setPlaylist(null);
    const forceRefresh = retry !== refreshRef.current.retry || retryRevision !== refreshRef.current.retryRevision;
    refreshRef.current = { retry, retryRevision };
    const request = playlistId ? load<{ playlist: Playlist }>('playlist', 1, playlistId, forceRefresh) : load<{ items: (DiscoveryTrack | Release | Playlist)[]; pages?: number }>(feed, page, undefined, forceRefresh);
    void request.then((result) => { if (!active) return; if ('playlist' in result) setPlaylist(result.playlist); else { setItems(Array.isArray(result.items) ? result.items : []); setPages(result.pages ?? 1); } }).catch(() => { if (active) setError('Check your connection and try again. The service may be temporarily unavailable.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [feed, page, playlistId, retry, retryRevision]);
  const trackRow = (track: DiscoveryTrack) => <TrackOptions stacked key={track.id || track.slug} track={track} onPlay={onPlay} onQueue={onQueue} onDownload={onDownload} onOpen={() => onOpen({ kind: 'track', slug: track.slug, track })}><article className="track"><button className="track-play" onClick={() => onOpen({ kind: 'track', slug: track.slug, track })}><Artwork url={track.artworkUrl}/><span className="track-text"><strong>{audioTitle(track.title)}</strong><small>{track.primaryArtist?.name || 'IslamicLib'}</small></span></button><button className="row-action" aria-label={`Add ${audioTitle(track.title)} to queue`} onClick={() => onQueue(track)}><ListMusic size={18}/></button>{track.downloadAllowed && <button className="row-action" aria-label={`Download ${audioTitle(track.title)}`} onClick={() => onDownload(track)}><Download size={18}/></button>}<button className="row-action" aria-label={`Play ${audioTitle(track.title)}`} onClick={() => onPlay(track)}><Play size={18}/></button></article></TrackOptions>;
  const featuredTrack = (track: DiscoveryTrack) => <TrackOptions stacked key={track.id || track.slug} track={track} onPlay={onPlay} onQueue={onQueue} onDownload={onDownload} onOpen={() => onOpen({ kind: 'track', slug: track.slug, track })}><article className="track"><button className="track-play" onClick={() => onOpen({ kind: 'track', slug: track.slug, track })}><Artwork url={track.artworkUrl}/><span className="track-text"><strong>{audioTitle(track.title)}</strong><small>{track.primaryArtist?.name || 'IslamicLib'}</small></span></button><button className="row-action" aria-label={`Play ${audioTitle(track.title)}`} onClick={() => onPlay(track)}><Play size={18}/></button><button className="row-action" aria-label={`Add ${audioTitle(track.title)} to queue`} onClick={() => onQueue(track)}><ListMusic size={18}/></button></article></TrackOptions>;
  return <LocalizedTree language={useMobileLanguage()}><section className="catalog-discovery" aria-label="Discover"><div className="catalog-discovery-heading"><p className="eyebrow">FIND SOMETHING TO LISTEN TO</p><h2>Explore</h2></div><div className="discovery-tabs" role="group" aria-label="Explore catalog collections">{([['trending', 'Trending', TrendingUp], ['new-releases', 'New releases', Disc3], ['public-playlists', 'Playlists', ListMusic]] as const).map(([id, label, Icon]) => <button className="text-button" aria-pressed={feed === id} key={id} onClick={() => { setFeed(id); setPage(1); setPlaylistId(null); }}><Icon size={16} aria-hidden="true"/>{label}</button>)}</div>{playlistId && <button className="catalog-detail-back" onClick={() => setPlaylistId(null)}><ArrowLeft size={18}/> All playlists</button>}{loading && <p className="loading-status" role="status">Loading…</p>}{error && !suppressError && <MessageCard title="Couldn’t load this collection" action={<button className="text-button" onClick={() => setRetry((value) => value + 1)}>Try again</button>}>{error}</MessageCard>}{playlist && <section className="catalog-playlist-detail"><header className="catalog-playlist-hero"><CatalogCoverStack tracks={(playlist.tracks ?? []).map(({ track }) => track)}/><div><p className="eyebrow">PUBLIC PLAYLIST</p><h3>{playlist.title}</h3><p className="footnote">{playlist.trackCount ?? playlist.tracks?.length ?? 0} recordings</p></div></header>{playlist.description && <p className="catalog-playlist-description">{playlist.description}</p>}<h3 className="catalog-track-heading">Recordings</h3><div className="catalog-detail-list">{(playlist.tracks ?? []).map(({ track }) => trackRow(track))}</div></section>}{!playlistId && <>{!loading && !error && items.length === 0 && <p className="footnote">Nothing to show yet.</p>}{feed === 'trending' && items.length > 0 && <div className="discovery-featured" aria-label="Trending recordings">{items.map((item) => featuredTrack(item as DiscoveryTrack))}</div>}{feed === 'new-releases' && items.map((item) => { const release = item as Release; return <button className="discovery-row" key={release.id} onClick={() => onOpen({ kind: 'album', slug: release.slug })}><span className="discovery-row-icon"><Disc3 size={20}/></span><span className="discovery-row-copy"><strong>{release.title}</strong><small>{release.artist?.name || 'IslamicLib'} · {release.trackCount} recordings</small></span><ArrowRight size={17}/></button>; })}{feed === 'public-playlists' && items.map((item) => { const entry = item as Playlist; return <button className="discovery-row" key={entry.id} onClick={() => setPlaylistId(entry.id)}><span className="discovery-row-icon"><ListMusic size={20}/></span><span className="discovery-row-copy"><strong>{entry.title}</strong><small>{entry.owner?.name || 'Community'} · {entry.trackCount ?? 0} recordings</small></span><ArrowRight size={17}/></button>; })}{pages > 1 && <div className="discovery-tabs"><button className="text-button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="text-button" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></div>}</>}</section></LocalizedTree>;
}
