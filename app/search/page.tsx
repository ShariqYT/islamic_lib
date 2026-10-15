import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { searchPublishedTracks } from "@/lib/catalog/service";
import { catalogLanguages, catalogSearchSchema, type CatalogSearch } from "@/lib/validation/catalog";
import { TrackActions } from "@/app/explore/track-actions";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { SearchHistoryControls } from "@/app/search/search-history-controls";

export const metadata = {
  title: "Search",
  description: "Search published nasheeds by title, artist, album, lyrics, language, and release date, with Arabic spelling normalization and close-match fallback.",
  alternates: { canonical: "/search" },
};

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function SearchResults({ searchParams }: { searchParams: SearchParams }) {
  const rawParams = await searchParams;
  const parsed = catalogSearchSchema.safeParse(rawParams);
  if (!parsed.success) {
    return <p className="search-message" role="alert">Some search filters are invalid. Update them and try again.</p>;
  }

  let result: Awaited<ReturnType<typeof searchPublishedTracks>> | null = null;
  let unavailable = false;
  try {
    await io();
    result = await searchPublishedTracks(parsed.data);
  } catch {
    unavailable = true;
  }

  return (
    <>
      <form action="/search" method="get" className="search-filters">
        <label className="search-query-field">Search title, artist, album, or transliteration
          <input type="search" name="q" maxLength={120} defaultValue={parsed.data.q ?? ""} placeholder="A title, artist, album, or transliteration" />
        </label>
        <p className="search-hint">Arabic diacritics and common letter forms are normalized. When exact results are empty, close spellings are checked across the 300 most recent public tracks.</p>
        <label>Search approved lyrics
          <input type="search" name="lyrics" maxLength={120} defaultValue={parsed.data.lyrics ?? ""} placeholder="A word or phrase in the lyrics" />
        </label>
        <label>Artist
          <input type="search" name="artist" maxLength={120} defaultValue={parsed.data.artist ?? ""} placeholder="Any artist" />
        </label>
        <label>Album
          <input type="search" name="album" maxLength={120} defaultValue={parsed.data.album ?? ""} placeholder="Any album" />
        </label>
        <label>Language
          <select name="language" defaultValue={parsed.data.language ?? ""}>
            <option value="">All languages</option>
            {catalogLanguages.map((language) => <option key={language} value={language}>{language}</option>)}
          </select>
        </label>
        <label>Released from
          <input type="date" name="releaseFrom" defaultValue={parsed.data.releaseFrom ?? ""} />
        </label>
        <label>Released through
          <input type="date" name="releaseTo" defaultValue={parsed.data.releaseTo ?? ""} />
        </label>
        <label>Sort by
          <select name="sort" defaultValue={parsed.data.sort}>
            <option value="recent">Newest first</option>
            <option value="title">Title A–Z</option>
          </select>
        </label>
        <input type="hidden" name="limit" value={parsed.data.limit} />
        <button className="button button-dark search-submit" type="submit">Search <span aria-hidden="true">→</span></button>
        <SearchHistoryControls />
      </form>

      {unavailable ? <section className="catalog-empty"><span className="empty-label">A MOMENT, PLEASE</span><h2>The collection is temporarily unavailable.</h2><p>Try your search again in a little while.</p></section> : result ? (
        <section aria-live="polite" aria-busy={false}>
          {parsed.data.q && <p className="search-playlist-link">Looking for a playlist? <Link href={`/playlists?q=${encodeURIComponent(parsed.data.q)}`}>Search public playlists for “{parsed.data.q}”</Link></p>}
          <div className="search-result-heading"><h2>{result.total} {result.total === 1 ? "recording" : "recordings"}</h2><span>Approved public catalog</span></div>
          {result.items.length ? <div className="catalog-track-list" aria-label="Search results">
            {result.items.map((track, index) => <article className="catalog-track" key={track.id}>
              <span className="catalog-track-index" aria-hidden="true">{String((result!.page - 1) * result!.limit + index + 1).padStart(2, "0")}</span>
              <CatalogArtwork src={track.artworkUrl} title={track.title} className="catalog-track-artwork" />
              <div className="catalog-track-info"><h3><Link href={`/tracks/${track.slug}`}>{track.title}</Link></h3><p><Link href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link> · {track.language}{track.albumTitle && track.albumSlug ? <> · <Link href={`/albums/${track.albumSlug}`}>{track.albumTitle}</Link></> : ""}</p></div>
              <span className="track-meta">{Math.floor(track.durationSeconds / 60)}:{String(track.durationSeconds % 60).padStart(2, "0")}</span>
              <TrackActions track={track} />
            </article>)}
          </div> : <p className="search-message">No published recordings match those filters.</p>}
          {result.pages > 1 && <nav className="history-pagination" aria-label="Search result pages">
            {result.page > 1 ? <Link className="button button-outline" href={searchPageHref(parsed.data, result.page - 1)}>← Previous</Link> : <span />}
            <span>Page {result.page} of {result.pages}</span>
            {result.page < result.pages ? <Link className="button button-outline" href={searchPageHref(parsed.data, result.page + 1)}>Next →</Link> : <span />}
          </nav>}
        </section>
      ) : null}
    </>
  );
}

function searchPageHref(query: CatalogSearch, page: number) {
  const params = new URLSearchParams();
  for (const key of ["q", "lyrics", "artist", "album", "language", "releaseFrom", "releaseTo", "sort"] as const) {
    const value = query[key];
    if (value !== undefined) params.set(key, value);
  }
  params.set("page", String(page));
  params.set("limit", String(query.limit));
  return `/search?${params.toString()}`;
}

function SearchLoading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  return <main className="subpage page-width search-page">
    <div className="section-kicker"><span>DISCOVER</span><span className="kicker-line" /> PUBLIC RECORDINGS</div>
    <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Find what you are looking for</p><h1>Search the<br /><em>collection.</em></h1><p className="subpage-lede">Search reviewed recordings by title, artist, album, approved lyrics, language, or release date.</p></div>
    <Suspense fallback={<SearchLoading />}><SearchResults searchParams={searchParams} /></Suspense>
  </main>;
}
