"use client";

import { useState } from "react";
import { ArrowDown, LoaderCircle } from "lucide-react";
import { TrackCard, TrackList } from "@/app/ui/track-card";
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
    <TrackList label="Published recordings" layout="grid">
      {items.map((track, index) => <li key={track.id}><TrackCard track={track} position={index + 1} /></li>)}
    </TrackList>
    <div className="explore-pagination" aria-live="polite">
      <p>Showing <strong>{items.length}</strong> of <strong>{total}</strong> recordings</p>
      {error && <p className="explore-pagination-error" role="alert">{error}</p>}
      {page < pages && <button className="ui-btn ui-btn-secondary" type="button" disabled={loading} onClick={() => void loadNextPage()}>{loading ? <><LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> Loading more</> : <>Load more <ArrowDown size={16} aria-hidden="true" /></>}</button>}
      {page >= pages && <span className="explore-end-note">You’re all caught up.</span>}
    </div>
  </>;
}
