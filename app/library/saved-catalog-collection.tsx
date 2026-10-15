"use client";

import Link from "next/link";
import { useState } from "react";

export interface SavedCatalogCollectionItem {
  id: string;
  title: string;
  href: string;
  meta: string;
}

export function SavedCatalogCollection({
  entity,
  initialItems,
  initialCount,
  viewAllHref,
}: {
  entity: "albums" | "artists";
  initialItems: SavedCatalogCollectionItem[];
  initialCount: number;
  viewAllHref?: string;
}) {
  const [items, setItems] = useState(initialItems);
  const [count, setCount] = useState(initialCount);
  const [pendingId, setPendingId] = useState("");
  const [error, setError] = useState("");
  const isAlbums = entity === "albums";
  const heading = isAlbums ? "Saved albums" : "Artists you follow";
  const endpoint = isAlbums ? "/api/library/albums" : "/api/library/follows";
  const idField = isAlbums ? "albumId" : "artistId";

  async function removeItem(item: SavedCatalogCollectionItem) {
    setPendingId(item.id);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [idField]: item.id }),
      });
      const result: { error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? `Could not update ${heading.toLowerCase()}.`);
      setItems((current) => current.filter(({ id }) => id !== item.id));
      setCount((current) => Math.max(0, current - 1));
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : `Could not update ${heading.toLowerCase()}.`);
    } finally {
      setPendingId("");
    }
  }

  return (
    <section className="library-section" aria-labelledby={`${entity}-heading`}>
      <div className="library-section-heading"><div><p className="eyebrow">{isAlbums ? "YOUR COLLECTION" : "YOUR PICKS"}</p><h2 id={`${entity}-heading`}>{heading}</h2></div><span>{count} {isAlbums ? "saved" : "following"}</span></div>
      {items.length ? <ul className="playlist-list saved-catalog-list">
        {items.map((item) => (
          <li key={item.id}>
            <span className="playlist-symbol" aria-hidden="true">{isAlbums ? "♫" : "✳"}</span>
            <Link className="track-title" href={item.href}>{item.title}</Link>
            <span className="track-meta">{item.meta}</span>
            <button className="track-save saved-catalog-remove" type="button" disabled={pendingId === item.id} onClick={() => void removeItem(item)}>
              {pendingId === item.id ? "Removing…" : "Remove"}
            </button>
          </li>
        ))}
      </ul> : <p className="library-empty">{isAlbums ? "Albums you save from their release pages will appear here." : "Artists you follow from their pages will appear here."}</p>}
      {viewAllHref && initialCount > initialItems.length && <Link className="library-collection-more" href={viewAllHref}>View all {isAlbums ? "saved albums" : "followed artists"} <span aria-hidden="true">→</span></Link>}
      {error && <p className="track-action-message track-action-error" role="status">{error}</p>}
    </section>
  );
}
