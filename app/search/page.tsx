import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { ArrowRight, ListMusic, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { searchPublishedTracks } from "@/lib/catalog/service";
import { catalogLanguages, catalogSearchSchema, type CatalogSearch } from "@/lib/validation/catalog";
import { SearchHistoryControls } from "@/app/search/search-history-controls";
import { SearchLanding } from "@/app/search/search-landing";
import { Pagination } from "@/app/ui/pagination";
import { SelectField } from "@/app/ui/select";
import { instrumentationDetails, instrumentationValues, moodDetails, moodValues } from "@/lib/catalog/sound";
import { TrackCard, TrackList } from "@/app/ui/track-card";

export const metadata = {
  title: "Search",
  description: "Search published nasheeds by title, artist, album, lyrics, language, and release date, with Arabic spelling normalization and close-match fallback.",
  alternates: { canonical: "/search" },
};

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;
const filterKeys = ["lyrics", "artist", "album", "language", "instrumentation", "mood", "releaseFrom", "releaseTo"] as const;
const filterLabels: Record<(typeof filterKeys)[number], string> = {
  lyrics: "Lyrics",
  artist: "Artist",
  album: "Album",
  language: "Language",
  instrumentation: "Sound",
  mood: "Mood",
  releaseFrom: "Released from",
  releaseTo: "Released through",
};

async function SearchResults({ searchParams }: { searchParams: SearchParams }) {
  const rawParams = await searchParams;
  const parsed = catalogSearchSchema.safeParse(rawParams);
  if (!parsed.success) {
    return <div className="ui-alert" data-tone="danger" role="alert"><SearchX size={18} aria-hidden="true" /><div><strong>Some search filters are invalid.</strong><p>Update them and try again.</p></div></div>;
  }

  const query = parsed.data;
  const activeFilters = filterKeys.filter((key) => query[key] !== undefined);
  // With nothing typed or filtered, /search is a starting point rather than a full catalog dump.
  const hasCriteria = Boolean(query.q) || activeFilters.length > 0 || query.sort !== "recent" || query.page > 1;

  let result: Awaited<ReturnType<typeof searchPublishedTracks>> | null = null;
  let unavailable = false;
  await io();
  if (hasCriteria) {
    try {
      result = await searchPublishedTracks(parsed.data);
    } catch {
      unavailable = true;
    }
  }

  return (
    <>
      <form action="/search" method="get" className="search-panel" role="search">
        <div className="search-bar">
          <label className="visually-hidden" htmlFor="search-query">Search title, artist, album, or transliteration</label>
          <span className="search-bar-field">
            <Search size={19} aria-hidden="true" />
            <input id="search-query" type="search" name="q" maxLength={120} defaultValue={query.q ?? ""} placeholder="Search a title, artist, album, or transliteration" />
          </span>
          <button className="ui-btn ui-btn-lg search-submit" type="submit">Search <ArrowRight size={16} aria-hidden="true" /></button>
        </div>
        <p className="search-hint">Arabic diacritics and common letter forms are normalized. When exact results are empty, close spellings are checked across the 300 most recent public tracks.</p>
        <details className="search-advanced" open={activeFilters.length > 0 || query.sort !== "recent"}>
          <summary>
            <span className="search-advanced-icon" aria-hidden="true"><SlidersHorizontal size={16} /></span>
            <span className="search-advanced-copy"><strong>Filters and sorting</strong><small>Lyrics, artist, album, language, sound, mood, release dates</small></span>
            {activeFilters.length ? <span className="ui-badge" data-tone="primary">{activeFilters.length} active</span> : null}
          </summary>
          <div className="search-advanced-grid">
            <div className="ui-field search-field-wide">
              <label className="ui-label" htmlFor="search-lyrics">Search approved lyrics</label>
              <input id="search-lyrics" className="ui-input" type="search" name="lyrics" maxLength={120} defaultValue={query.lyrics ?? ""} placeholder="A word or phrase in the lyrics" />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-artist">Artist</label>
              <input id="search-artist" className="ui-input" type="search" name="artist" maxLength={120} defaultValue={query.artist ?? ""} placeholder="Any artist" />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-album">Album</label>
              <input id="search-album" className="ui-input" type="search" name="album" maxLength={120} defaultValue={query.album ?? ""} placeholder="Any album" />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-language">Language</label>
              <SelectField id="search-language" name="language" defaultValue={query.language ?? ""} options={[{ value: "", label: "All languages" }, ...catalogLanguages.map((language) => ({ value: language, label: language }))]} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-instrumentation">Sound</label>
              <SelectField id="search-instrumentation" name="instrumentation" defaultValue={query.instrumentation ?? ""} options={[{ value: "", label: "Any sound" }, ...instrumentationValues.map((value) => ({ value, label: instrumentationDetails[value].label }))]} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-mood">Mood or occasion</label>
              <SelectField id="search-mood" name="mood" defaultValue={query.mood ?? ""} options={[{ value: "", label: "Any mood" }, ...moodValues.map((value) => ({ value, label: moodDetails[value].label }))]} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-release-from">Released from</label>
              <input id="search-release-from" className="ui-input" type="date" name="releaseFrom" defaultValue={query.releaseFrom ?? ""} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-release-to">Released through</label>
              <input id="search-release-to" className="ui-input" type="date" name="releaseTo" defaultValue={query.releaseTo ?? ""} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-sort">Sort by</label>
              <SelectField id="search-sort" name="sort" defaultValue={query.sort} options={[{ value: "recent", label: "Newest first" }, { value: "title", label: "Title A–Z" }]} />
            </div>
          </div>
          <div className="search-advanced-actions">
            <Link className="ui-btn ui-btn-ghost ui-btn-sm" href={query.q ? `/search?q=${encodeURIComponent(query.q)}` : "/search"}>Reset filters</Link>
            <button className="ui-btn ui-btn-sm" type="submit">Apply filters</button>
          </div>
        </details>
        <input type="hidden" name="limit" value={query.limit} />
        <SearchHistoryControls />
      </form>

      {unavailable ? <section className="ui-empty search-empty"><span className="ui-empty-icon"><SearchX size={24} aria-hidden="true" /></span><h2>The collection is temporarily unavailable.</h2><p>Try your search again in a little while.</p></section> : result ? (
        <section className="track-section" aria-live="polite" aria-busy={false} aria-labelledby="search-results-title">
          <header className="track-section-header">
            <div>
              <h2 id="search-results-title">{result.total.toLocaleString("en")} {result.total === 1 ? "recording" : "recordings"}</h2>
              <p>{query.q ? <>Results for “{query.q}” in the approved public catalog</> : "Approved public catalog"}</p>
            </div>
            {query.q ? <Link className="ui-btn ui-btn-secondary ui-btn-sm" href={`/playlists?q=${encodeURIComponent(query.q)}`}><ListMusic size={15} aria-hidden="true" /> Search playlists for “{query.q}”</Link> : null}
          </header>
          {activeFilters.length ? <div className="search-active-filters" aria-label="Active filters">
            {activeFilters.map((key) => <Link key={key} className="search-filter-chip" href={searchPageHref({ ...query, [key]: undefined }, 1)} aria-label={`Remove ${filterLabels[key]} filter`}>
              <span>{filterLabels[key]}:</span> {filterValueLabel(key, query[key])} <X size={13} aria-hidden="true" />
            </Link>)}
          </div> : null}
          {result.items.length ? <TrackList label="Search results">
            {result.items.map((track, index) => <li key={track.id}><TrackCard track={track} position={(result!.page - 1) * result!.limit + index + 1} /></li>)}
          </TrackList> : <div className="ui-empty search-empty"><span className="ui-empty-icon"><SearchX size={24} aria-hidden="true" /></span><h3>No published recordings match those filters.</h3><p>Try a shorter phrase, check the spelling, or remove a filter.</p></div>}
          <Pagination href="/search" page={result.page} pages={result.pages} label="Search results" params={searchParamsFor(query)} total={result.total} noun={["recording", "recordings"]} anchor="search-results-title" />
        </section>
      ) : <SearchLanding />}
    </>
  );
}

function filterValueLabel(key: (typeof filterKeys)[number], value: string | undefined) {
  if (key === "instrumentation" && value && value in instrumentationDetails) return instrumentationDetails[value as keyof typeof instrumentationDetails].label;
  if (key === "mood" && value && value in moodDetails) return moodDetails[value as keyof typeof moodDetails].label;
  return value;
}

/** Query parameters that describe the current search (everything except the page). */
function searchParamsFor(query: Partial<CatalogSearch> & Pick<CatalogSearch, "limit">) {
  const params: Record<string, string | undefined> = {};
  for (const key of ["q", "lyrics", "artist", "album", "language", "instrumentation", "mood", "releaseFrom", "releaseTo", "sort"] as const) params[key] = query[key];
  if (query.limit !== 24) params.limit = String(query.limit);
  return params;
}

function searchPageHref(query: Partial<CatalogSearch> & Pick<CatalogSearch, "limit">, page: number) {
  const params = new URLSearchParams();
  for (const key of ["q", "lyrics", "artist", "album", "language", "instrumentation", "mood", "releaseFrom", "releaseTo", "sort"] as const) {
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
