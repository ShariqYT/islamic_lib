import { TrackOptions } from './track-options';
import { useEffect, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { Artwork } from './artwork';
import { Download, ListMusic, Play } from 'lucide-react';
import type { DiscoveryTrack } from './discovery';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';
import { cachedCatalogRequest, catalogCacheTtl } from './catalog-cache';

export type DetailTarget = { kind: 'track' | 'artist' | 'album'; slug: string };
type Detail = DiscoveryTrack & { name?: string; biography?: string; description?: string; language?: string; releaseDate?: string; durationSeconds?: number; artist?: { name: string; slug: string }; primaryArtist?: { name?: string; slug?: string }; album?: { title: string; slug: string } | null; pageTracks?: DiscoveryTrack[]; page?: number; pages?: number; albums?: { title: string; slug: string }[] };
export function CatalogDetail({ target, onClose, onOpen, onPlay, onDownload, onQueue }: { target: DetailTarget; onClose: () => void; onOpen: (target: DetailTarget) => void; onPlay: (track: DiscoveryTrack) => void; onDownload: (track: DiscoveryTrack) => void; onQueue: (track: DiscoveryTrack) => void }) {
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [related, setRelated] = useState<DiscoveryTrack[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => { setPage(1); }, [target.kind, target.slug]);
  useEffect(() => {
    let active = true; setLoading(true); setError(''); setDetail(null);
    const request = cachedCatalogRequest(`detail:${target.kind}:${target.slug}:page:${page}`, () => isTauri()
      ? invoke<{ detail: Detail }>('catalog_detail', { ...target, page })
      : fetch(`https://islamiclib.vercel.app/api/catalog/detail/${target.kind}/${encodeURIComponent(target.slug)}?page=${page}`).then((response) => { if (!response.ok) throw Error(); return response.json() as Promise<{ detail: Detail }>; }),
    { ttlMs: catalogCacheTtl.detail });
    void request.then((result) => { if (active) setDetail(result.detail); }).catch(() => { if (active) setError('Could not load this catalog item.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [target.kind, target.slug, page, retry]);
  useEffect(() => {
    setRelated([]);
    if (target.kind !== 'track' || !detail?.id) return;
    let active = true;
    const id = detail.id;
    void cachedCatalogRequest(`related:${id}`, () => isTauri()
      ? invoke<{ items: DiscoveryTrack[] }>('catalog_related', { id })
      : fetch(`https://islamiclib.vercel.app/api/catalog/autoplay?after=${encodeURIComponent(id)}&exclude=${encodeURIComponent(id)}&limit=5`).then((response) => { if (!response.ok) throw Error(); return response.json() as Promise<{ items: DiscoveryTrack[] }>; }),
    { ttlMs: catalogCacheTtl.detail }).then((result) => { if (active && Array.isArray(result.items)) setRelated(result.items); }).catch(() => {});
    return () => { active = false; };
  }, [detail?.id, target.kind]);
  return <LocalizedTree language={useMobileLanguage()}><section className="catalog-detail"><button className="text-button" onClick={onClose}>Back to discovery</button>{loading && <p role="status">Loading…</p>}{error && <p role="alert">{error} <button className="text-button" onClick={() => setRetry((value) => value + 1)}>Retry</button></p>}{detail && <><p className="eyebrow">{target.kind}</p><h2>{detail.title || detail.name}</h2>{target.kind === 'track' && <><Artwork className="detail-art" url={detail.artworkUrl}/><button className="icon-button" aria-label={`Play ${detail.title}`} onClick={() => onPlay(detail)}><Play size={18}/></button><button className="icon-button" aria-label={`Add ${detail.title} to queue`} onClick={() => onQueue(detail)}><ListMusic size={18}/></button>{detail.downloadAllowed && <button className="icon-button" aria-label={`Download ${detail.title}`} onClick={() => onDownload(detail)}><Download size={18}/></button>}{detail.description && <p>{detail.description}</p>}{detail.lyrics && <details><summary>Lyrics</summary><p className="detail-lyrics">{detail.lyrics.unsyncedText || detail.lyrics.lines?.map((line) => line.text).filter(Boolean).join('\n')}</p></details>}</>}{detail.biography && <p>{detail.biography}</p>}{detail.language && <p className="footnote">{detail.language}</p>}{detail.artist && <button className="text-button" onClick={() => onOpen({ kind: 'artist', slug: detail.artist!.slug })}>{detail.artist.name}</button>}{detail.primaryArtist?.slug && <button className="text-button" onClick={() => onOpen({ kind: 'artist', slug: detail.primaryArtist!.slug! })}>{detail.primaryArtist.name}</button>}{detail.album?.slug && <button className="text-button" onClick={() => onOpen({ kind: 'album', slug: detail.album!.slug })}>{detail.album.title}</button>}{(detail.albums ?? []).map((album) => <button className="discovery-row" key={album.slug} onClick={() => onOpen({ kind: 'album', slug: album.slug })}><strong>{album.title}</strong><small>Album</small></button>)}{related.length > 0 && <section><h3>Similar recordings</h3>{related.map((track) => <TrackOptions key={track.id} track={track} onPlay={onPlay} onQueue={onQueue} onDownload={onDownload} onOpen={() => onOpen({ kind: 'track', slug: track.slug })}><article className="track"><Artwork url={track.artworkUrl}/><button className="track-play" onClick={() => onOpen({ kind: 'track', slug: track.slug })}><span className="track-text"><strong>{track.title}</strong><small>{track.primaryArtist?.name || 'IslamicLib'}</small></span></button><button className="row-action" aria-label={`Add ${track.title} to queue`} onClick={() => onQueue(track)}><ListMusic size={18}/></button><button className="row-action" aria-label={`Play ${track.title}`} onClick={() => onPlay(track)}><Play size={18}/></button></article></TrackOptions>)}</section>}{(detail.pageTracks ?? []).map((track) => <TrackOptions key={track.id} track={track} onPlay={onPlay} onQueue={onQueue} onDownload={onDownload} onOpen={() => onOpen({ kind: 'track', slug: track.slug })}><article className="track"><Artwork url={track.artworkUrl}/><button className="track-play" onClick={() => onOpen({ kind: 'track', slug: track.slug })}><span className="track-text"><strong>{track.title}</strong><small>{track.primaryArtist?.name || 'IslamicLib'}</small></span></button><button className="row-action" aria-label={`Add ${track.title} to queue`} onClick={() => onQueue(track)}><ListMusic size={18}/></button><button className="row-action" aria-label={`Play ${track.title}`} onClick={() => onPlay(track)}><Play size={18}/></button></article></TrackOptions>)}{(detail.pages ?? 1) > 1 && <div className="discovery-tabs"><button className="text-button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {detail.pages}</span><button className="text-button" disabled={page >= detail.pages!} onClick={() => setPage(page + 1)}>Next</button></div>}</>}</section></LocalizedTree>;
}
