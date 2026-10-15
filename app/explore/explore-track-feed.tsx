"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDown, LoaderCircle } from "lucide-react";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { TrackActions } from "@/app/explore/track-actions";
import { showToast } from "@/app/ui/toast-viewport";
import type { PlayerTrack } from "@/lib/player/types";

type ExploreTrack = PlayerTrack & { releaseDate?: Date | null; albumTitle?: string; albumSlug?: string };
type ExploreTrackPage = { items: ExploreTrack[]; page: number; limit: number; total: number; pages: number };

export function ExploreTrackFeed({ initialPage }: { initialPage: ExploreTrackPage }) {
  const [items, setItems] = useState(initialPage.items);
  const [page, setPage] = useState(initialPage.page);
  const [pages, setPages] = useState(initialPage.pages);
  const [total, setTotal] = useState(initialPage.total);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadNextPage() {
    if (loading || page >= pages) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/catalog/tracks?page=${page + 1}&limit=${initialPage.limit}&sort=recent`, { cache: "no-store" });
      const result = await response.json() as ExploreTrackPage & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not load more recordings.");
      setItems((current) => [...current, ...result.items.filter((track) => !current.some((existing) => existing.id === track.id))]);
      setPage(result.page);
      setPages(result.pages);
      setTotal(result.total);
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : "Could not load more recordings.";
      setError(message);
      showToast(message, "error");
    } finally {
      setLoading(false);
    }
  }

  return <>
    <ol className="explore-track-grid">
      {items.map((track, index) => <li className="explore-track-card" key={track.id}>
        <span className="explore-track-index" aria-label={`Track ${index + 1}`}>{String(index + 1).padStart(2, "0")}</span>
        <Link className="explore-track-cover-link" href={`/tracks/${track.slug}`} aria-label={`View ${track.title}`}><CatalogArtwork src={track.artworkUrl} title={track.title} className="explore-track-cover" /></Link>
        <div className="explore-track-description"><h3><Link href={`/tracks/${track.slug}`}>{track.title}</Link></h3><p><Link href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link></p><div className="explore-track-tags"><span>{track.language}</span>{track.albumTitle && <span>{track.albumTitle}</span>}</div></div>
        <span className="explore-track-duration">{Math.floor(track.durationSeconds / 60)}:{String(track.durationSeconds % 60).padStart(2, "0")}</span>
        <TrackActions track={track} />
      </li>)}
    </ol>
    <div className="explore-pagination" aria-live="polite">
      <p>Showing <strong>{items.length}</strong> of <strong>{total}</strong> recordings</p>
      {error && <p className="explore-pagination-error" role="alert">{error}</p>}
      {page < pages && <button className="button button-glass" type="button" disabled={loading} onClick={() => void loadNextPage()}>{loading ? <><LoaderCircle className="is-spinning" size={17} /> Loading more</> : <>Load more <ArrowDown size={16} aria-hidden="true" /></>}</button>}
      {page >= pages && <span className="explore-end-note">You’re all caught up.</span>}
    </div>
  </>;
}
