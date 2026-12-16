import { audioTitle } from './audio-title';
import { TrackOptions } from './track-options';
import { useEffect, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { Artwork } from './artwork';
import { ArrowLeft, Download, ListMusic, Play } from 'lucide-react';
import type { DiscoveryTrack } from './discovery';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';
import { cachedCatalogRequest, catalogCacheTtl } from './catalog-cache';

export type DetailTarget = { kind: 'track' | 'artist' | 'album'; slug: string; track?: DiscoveryTrack };
type Detail = DiscoveryTrack & { name?: string; biography?: string; description?: string; language?: string; releaseDate?: string; durationSeconds?: number; artist?: { name: string; slug: string }; primaryArtist?: { name?: string; slug?: string }; album?: { title: string; slug: string } | null; pageTracks?: DiscoveryTrack[]; page?: number; pages?: number; albums?: { title: string; slug: string }[] };
export function CatalogDetail({ target, onClose, onOpen, onPlay, onDownload, onQueue }: { target: DetailTarget; onClose: () => void; onOpen: (target: DetailTarget) => void; onPlay: (track: DiscoveryTrack) => void; onDownload: (track: DiscoveryTrack) => void; onQueue: (track: DiscoveryTrack) => void }) {
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<Detail | null>(target.kind === 'track' ? target.track ?? null : null);
  const [related, setRelated] = useState<DiscoveryTrack[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => { setPage(1); }, [target.kind, target.slug]);
  useEffect(() => {
    let active = true; setLoading(true); setError(''); setDetail(target.kind === 'track' ? target.track ?? null : null);
    const request = cachedCatalogRequest(`detail:${target.kind}:${target.slug}:page:${page}`, () => isTauri()
      ? invoke<{ detail: Detail }>('catalog_detail', { ...target, page })
      : fetch(`https://islamiclib.vercel.app/api/catalog/detail/${target.kind}/${encodeURIComponent(target.slug)}?page=${page}`).then((response) => { if (!response.ok) throw Error(); return response.json() as Promise<{ detail: Detail }>; }),
    { ttlMs: catalogCacheTtl.detail });
    void request.then((result) => { if (active) setDetail(result.detail); }).catch(() => { if (active) setError(target.kind === 'track' && target.track ? 'Showing available recording information. Full details could not be loaded.' : 'Could not load this catalog item.'); }).finally(() => { if (active) setLoading(false); });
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
  const trackRow = (track: DiscoveryTrack) => <TrackOptions stacked key={track.id || track.slug} track={track} onPlay={onPlay} onQueue={onQueue} onDownload={onDownload} onOpen={() => onOpen({ kind: 'track', slug: track.slug, track })}><article className="track"><button className="track-play" onClick={() => onOpen({ kind: 'track', slug: track.slug, track })}><Artwork url={track.artworkUrl}/><span className="track-text"><strong>{audioTitle(track.title)}</strong><small>{track.primaryArtist?.name || 'IslamicLib'}</small></span></button><button className="row-action" aria-label={`Play ${audioTitle(track.title)}`} onClick={() => onPlay(track)}><Play size={18}/></button><button className="row-action" aria-label={`Add ${audioTitle(track.title)} to queue`} onClick={() => onQueue(track)}><ListMusic size={18}/></button>{track.downloadAllowed && <button className="row-action" aria-label={`Download ${audioTitle(track.title)}`} onClick={() => onDownload(track)}><Download size={18}/></button>}</article></TrackOptions>;
  const cover = target.kind === 'track' ? detail?.artworkUrl : detail?.pageTracks?.find((track) => track.artworkUrl)?.artworkUrl;
  return <LocalizedTree language={useMobileLanguage()}><section className="catalog-detail"><button className="catalog-detail-back" onClick={onClose}><ArrowLeft size={18}/> Back to discovery</button>{loading && <p role="status">Loading…</p>}{error && <p role="alert">{error} <button className="text-button" onClick={() => setRetry((value) => value + 1)}>Retry</button></p>}{detail && <>
    <header className="catalog-detail-hero"><Artwork className="detail-art" url={cover}/><div className="catalog-detail-identity"><p className="eyebrow">{target.kind}</p><h2>{target.kind === 'track' ? audioTitle(detail.title || detail.name || '') : detail.title || detail.name}</h2>{detail.primaryArtist?.name && !detail.primaryArtist.slug && <p className="footnote">{detail.primaryArtist.name}</p>}{detail.artist && <button className="text-button catalog-detail-artist" onClick={() => onOpen({ kind: 'artist', slug: detail.artist!.slug })}>{detail.artist.name}</button>}{detail.primaryArtist?.slug && <button className="text-button catalog-detail-artist" onClick={() => onOpen({ kind: 'artist', slug: detail.primaryArtist!.slug! })}>{detail.primaryArtist.name}</button>}{detail.language && <p className="footnote">{detail.language}</p>}</div></header>
    {target.kind === 'track' && <><div className="catalog-detail-actions"><button className="primary" onClick={() => onPlay(detail)}><Play size={17}/> Play</button><button className="icon-button" aria-label={`Add ${audioTitle(detail.title)} to queue`} onClick={() => onQueue(detail)}><ListMusic size={18}/></button>{detail.downloadAllowed && <button className="icon-button" aria-label={`Download ${audioTitle(detail.title)}`} onClick={() => onDownload(detail)}><Download size={18}/></button>}</div>{detail.description && <p>{detail.description}</p>}{detail.lyrics && <details><summary>Lyrics</summary><p className="detail-lyrics">{detail.lyrics.unsyncedText || detail.lyrics.lines?.map((line) => line.text).filter(Boolean).join('\n')}</p></details>}</>}
    {detail.biography && <p>{detail.biography}</p>}{detail.album?.slug && <button className="text-button" onClick={() => onOpen({ kind: 'album', slug: detail.album!.slug })}>{detail.album.title}</button>}
    {(detail.albums ?? []).map((album) => <button className="discovery-row" key={album.slug} onClick={() => onOpen({ kind: 'album', slug: album.slug })}><strong>{album.title}</strong><small>Album</small></button>)}
    {(detail.pageTracks?.length ?? 0) > 0 && <section className="catalog-detail-recordings"><h3>Recordings</h3><div className="catalog-detail-list">{detail.pageTracks!.map(trackRow)}</div></section>}
    {related.length > 0 && <section className="catalog-detail-recordings"><h3>Similar recordings</h3><div className="catalog-detail-list">{related.map(trackRow)}</div></section>}
    {(detail.pages ?? 1) > 1 && <div className="discovery-tabs"><button className="text-button" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {detail.pages}</span><button className="text-button" disabled={page >= detail.pages!} onClick={() => setPage(page + 1)}>Next</button></div>}
  </>}</section></LocalizedTree>;
}
