"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, BookmarkMinus, Disc3, LoaderCircle, UserMinus, Users } from "lucide-react";
import { CollectionCard, CollectionGrid, SectionHeader } from "@/app/ui/collection-card";
import { showToast } from "@/app/ui/toast-viewport";

export interface SavedCatalogCollectionItem {
  id: string;
  title: string;
  href: string;
  meta: string;
  detail?: string;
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
  const isAlbums = entity === "albums";
  const heading = isAlbums ? "Saved albums" : "Artists you follow";
  const endpoint = isAlbums ? "/api/library/albums" : "/api/library/follows";
  const idField = isAlbums ? "albumId" : "artistId";

  async function removeItem(item: SavedCatalogCollectionItem) {
    setPendingId(item.id);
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
      showToast(isAlbums ? "Album removed from your library" : "Artist unfollowed", "success", { description: item.title });
    } catch (removeError) {
      showToast(removeError instanceof Error ? removeError.message : `Could not update ${heading.toLowerCase()}.`, "error");
    } finally {
      setPendingId("");
    }
  }

  return (
    <section className="track-section" aria-labelledby={`${entity}-heading`}>
      <SectionHeader
        id={`${entity}-heading`}
        title={heading}
        description={isAlbums ? "Releases you saved to come back to." : "Artists whose recordings you want to keep up with."}
        aside={<span className="ui-badge library-section-count">{count} {isAlbums ? "saved" : "following"}</span>}
      />
      {items.length ? (
        <CollectionGrid label={heading}>
          {items.map((item) => (
            <li key={item.id}>
              <CollectionCard
                kind={isAlbums ? "album" : "artist"}
                href={item.href}
                title={item.title}
                subtitle={item.meta}
                meta={item.detail}
                action={(
                  <button className="ui-btn ui-btn-ghost ui-btn-sm" type="button" disabled={pendingId === item.id} onClick={() => void removeItem(item)} aria-label={`${isAlbums ? "Remove" : "Unfollow"} ${item.title}`}>
                    {pendingId === item.id ? <LoaderCircle className="ui-spinner" size={14} aria-hidden="true" /> : isAlbums ? <BookmarkMinus size={14} aria-hidden="true" /> : <UserMinus size={14} aria-hidden="true" />}
                    {isAlbums ? "Remove" : "Unfollow"}
                  </button>
                )}
              />
            </li>
          ))}
        </CollectionGrid>
      ) : (
        <div className="ui-empty library-empty-card">
          <span className="ui-empty-icon">{isAlbums ? <Disc3 size={24} aria-hidden="true" /> : <Users size={24} aria-hidden="true" />}</span>
          <h3>{isAlbums ? "No saved albums yet." : "You’re not following anyone yet."}</h3>
          <p>{isAlbums ? "Use “Save album” on a release page and it will appear here." : "Use “Follow artist” on an artist page to keep their work close."}</p>
          <Link className="ui-btn" href={isAlbums ? "/new-releases" : "/explore"}>{isAlbums ? "Browse new releases" : "Explore the collection"}</Link>
        </div>
      )}
      {viewAllHref && initialCount > initialItems.length ? <Link className="library-view-all" href={viewAllHref}>View all {isAlbums ? "saved albums" : "followed artists"} <ArrowRight size={15} aria-hidden="true" /></Link> : null}
    </section>
  );
}
