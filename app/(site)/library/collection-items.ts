import type { SavedCatalogCollectionItem } from "@/app/(site)/library/saved-catalog-collection";

type SavedAlbumRow = { savedAt?: string | Date; album: { id: string; title: string; slug: string; releaseDate?: string | Date | null; artist: { name: string } } };
type FollowedArtistRow = { followedAt?: string | Date; artist: { id: string; name: string; slug: string } };

function shortDate(value: string | Date | undefined | null, options: Intl.DateTimeFormatOptions) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en", { ...options, timeZone: "UTC" });
}

/** Maps saved-album rows from the library service to collection cards. */
export function savedAlbumItems(rows: SavedAlbumRow[]): SavedCatalogCollectionItem[] {
  return rows.map(({ album, savedAt }) => {
    const saved = shortDate(savedAt, { month: "short", day: "numeric", year: "numeric" });
    return { id: album.id, title: album.title, href: `/albums/${album.slug}`, meta: album.artist.name, detail: saved ? `Saved ${saved}` : undefined };
  });
}

/** Maps followed-artist rows from the library service to collection cards. */
export function followedArtistItems(rows: FollowedArtistRow[]): SavedCatalogCollectionItem[] {
  return rows.map(({ artist, followedAt }) => {
    const since = shortDate(followedAt, { month: "short", year: "numeric" });
    return { id: artist.id, title: artist.name, href: `/artists/${artist.slug}`, meta: "Artist", detail: since ? `Following since ${since}` : undefined };
  });
}
