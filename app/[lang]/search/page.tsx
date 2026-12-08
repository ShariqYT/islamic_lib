import type { Metadata } from "next";

import { Disclosure, DisclosureTrigger, DisclosureContent } from "@/app/ui/disclosure";
import { PageLoading } from "@/app/ui/page-loading";
import { getDictionary } from "@/lib/i18n/server";
import { fill } from "@/lib/i18n/fill";
import { instrumentationLabel } from "@/lib/i18n/labels";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { ArrowRight, ListMusic, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { searchPublishedTracks } from "@/lib/catalog/service";
import { catalogLanguages, catalogSearchSchema, type CatalogSearch } from "@/lib/validation/catalog";
import { SearchHistoryControls } from "@/app/[lang]/search/search-history-controls";
import { SearchLanding } from "@/app/[lang]/search/search-landing";
import { Pagination } from "@/app/ui/pagination";
import { SelectField } from "@/app/ui/select";
import { instrumentationDetails, instrumentationValues, moodDetails, moodValues } from "@/lib/catalog/sound";
import { recordingTypeDetails, recordingTypeValues } from "@/lib/catalog/recording-type";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/search",
    locale: isLocale(lang) ? lang : undefined,
    title: "Search",
    description: "Search published devotional recordings, including naats, by title, artist, album, lyrics, language, and release date.",
  });
}

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;
const filterKeys = ["lyrics", "artist", "album", "recordingType", "language", "instrumentation", "mood", "releaseFrom", "releaseTo"] as const;

async function SearchResults({ searchParams }: { searchParams: SearchParams }) {
  const rawParams = await searchParams;
  const t = await getDictionary();
  const x = t.search;
  const filterLabels: Record<(typeof filterKeys)[number], string> = {
    lyrics: x.lyrics, artist: x.artist, album: x.album, recordingType: x.recordingType, language: x.language, instrumentation: x.sound, mood: x.mood, releaseFrom: x.releasedFrom, releaseTo: x.releasedThrough,
  };
  const parsed = catalogSearchSchema.safeParse(rawParams);
  if (!parsed.success) {
    return <div className="ui-alert" data-tone="danger" role="alert"><SearchX size={18} aria-hidden="true" /><div><strong>{x.invalid}</strong><p>{x.invalidBody}</p></div></div>;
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
          <label className="visually-hidden" htmlFor="search-query">{x.fieldLabel}</label>
          <span className="search-bar-field">
            <Search size={19} aria-hidden="true" />
            <input id="search-query" type="search" name="q" maxLength={120} defaultValue={query.q ?? ""} placeholder={x.placeholder} />
          </span>
          <button className="ui-btn ui-btn-lg search-submit" type="submit">{x.button} <ArrowRight size={16} aria-hidden="true" /></button>
        </div>
        <p className="search-hint">{x.hint}</p>
        <Disclosure className="search-advanced" defaultOpen={activeFilters.length > 0 || query.sort !== "recent"} key={JSON.stringify(query)}>
          <DisclosureTrigger>
            <span className="search-advanced-icon" aria-hidden="true"><SlidersHorizontal size={16} /></span>
            <span className="search-advanced-copy"><strong>{x.filters}</strong><small>{x.filtersHint}</small></span>
            {activeFilters.length ? <span className="ui-badge" data-tone="primary">{fill(x.active, { count: activeFilters.length })}</span> : null}
          </DisclosureTrigger><DisclosureContent forceMount>
          <div className="search-advanced-grid">
            <div className="ui-field search-field-wide">
              <label className="ui-label" htmlFor="search-lyrics">{x.lyricsLabel}</label>
              <input id="search-lyrics" className="ui-input" type="search" name="lyrics" maxLength={120} defaultValue={query.lyrics ?? ""} placeholder={x.lyricsPlaceholder} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-artist">{x.artist}</label>
              <input id="search-artist" className="ui-input" type="search" name="artist" maxLength={120} defaultValue={query.artist ?? ""} placeholder={x.anyArtist} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-album">{x.album}</label>
              <input id="search-album" className="ui-input" type="search" name="album" maxLength={120} defaultValue={query.album ?? ""} placeholder={x.anyAlbum} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-recording-type">{x.recordingType}</label>
              <SelectField id="search-recording-type" name="recordingType" defaultValue={query.recordingType ?? ""} options={[{ value: "", label: x.allTypes }, ...recordingTypeValues.map((type) => ({ value: type, label: type === "NAAT" ? x.naat : x.nasheed }))]} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-language">{x.language}</label>
              <SelectField id="search-language" name="language" defaultValue={query.language ?? ""} options={[{ value: "", label: x.allLanguages }, ...catalogLanguages.map((language) => ({ value: language, label: language }))]} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-instrumentation">{x.sound}</label>
              <SelectField id="search-instrumentation" name="instrumentation" defaultValue={query.instrumentation ?? ""} options={[{ value: "", label: x.anySound }, ...instrumentationValues.map((value) => ({ value, label: instrumentationLabel(t, value) }))]} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-mood">{x.mood}</label>
              <SelectField id="search-mood" name="mood" defaultValue={query.mood ?? ""} options={[{ value: "", label: x.anyMood }, ...moodValues.map((value) => ({ value, label: t.stations.moods[value].title }))]} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-release-from">{x.releasedFrom}</label>
              <input id="search-release-from" className="ui-input" type="date" name="releaseFrom" defaultValue={query.releaseFrom ?? ""} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-release-to">{x.releasedThrough}</label>
              <input id="search-release-to" className="ui-input" type="date" name="releaseTo" defaultValue={query.releaseTo ?? ""} />
            </div>
            <div className="ui-field">
              <label className="ui-label" htmlFor="search-sort">{x.sortBy}</label>
              <SelectField id="search-sort" name="sort" defaultValue={query.sort} options={[{ value: "recent", label: x.newest }, { value: "title", label: x.titleAz }]} />
            </div>
          </div>
          <div className="search-advanced-actions">
            <Link className="ui-btn ui-btn-ghost ui-btn-sm" href={query.q ? `/search?q=${encodeURIComponent(query.q)}` : "/search"}>{x.reset}</Link>
            <button className="ui-btn ui-btn-sm" type="submit">{x.apply}</button>
          </div>
        </DisclosureContent></Disclosure>
        <input type="hidden" name="limit" value={query.limit} />
        <SearchHistoryControls />
      </form>

      {unavailable ? <section className="ui-empty search-empty"><span className="ui-empty-icon"><SearchX size={24} aria-hidden="true" /></span><h2>{x.unavailable}</h2><p>{x.unavailableBody}</p></section> : result ? (
        <section className="track-section" aria-live="polite" aria-busy={false} aria-labelledby="search-results-title">
          <header className="track-section-header">
            <div>
              <h2 id="search-results-title">{result.total === 1 ? x.oneResult : fill(x.results, { count: result.total.toLocaleString("en") })}</h2>
              <p>{query.q ? fill(x.resultsFor, { query: query.q }) : x.approvedCatalog}</p>
            </div>
            {query.q ? <Link className="ui-btn ui-btn-secondary ui-btn-sm" href={`/playlists?q=${encodeURIComponent(query.q)}`}><ListMusic size={15} aria-hidden="true" /> {fill(x.searchPlaylists, { query: query.q })}</Link> : null}
          </header>
          {activeFilters.length ? <div className="search-active-filters" aria-label="Active filters">
            {activeFilters.map((key) => <Link key={key} className="search-filter-chip" href={searchPageHref({ ...query, [key]: undefined }, 1)} aria-label={fill(x.removeFilter, { name: filterLabels[key] })}>
              <span>{filterLabels[key]}:</span> {filterValueLabel(t, key, query[key])} <X size={13} aria-hidden="true" />
            </Link>)}
          </div> : null}
          {result.items.length ? <TrackList label={x.resultsLabel}>
            {result.items.map((track, index) => <li key={track.id}><TrackCard track={track} position={(result!.page - 1) * result!.limit + index + 1} /></li>)}
          </TrackList> : <div className="ui-empty search-empty"><span className="ui-empty-icon"><SearchX size={24} aria-hidden="true" /></span><h3>{x.noMatches}</h3><p>{x.noMatchesHint}</p></div>}
          <Pagination href="/search" page={result.page} pages={result.pages} label={x.resultsLabel} params={searchParamsFor(query)} total={result.total} noun={["recording", "recordings"]} anchor="search-results-title" />
        </section>
      ) : <SearchLanding />}
    </>
  );
}

function filterValueLabel(t: Dictionary, key: (typeof filterKeys)[number], value: string | undefined) {
  if (key === "recordingType" && value && value in recordingTypeDetails) return value === "NAAT" ? t.search.naat : t.search.nasheed;
  if (key === "instrumentation" && value && value in instrumentationDetails) return instrumentationLabel(t, value as keyof typeof instrumentationDetails);
  if (key === "mood" && value && value in moodDetails) return t.stations.moods[value as keyof typeof moodDetails].title;
  return value;
}

/** Query parameters that describe the current search (everything except the page). */
function searchParamsFor(query: Partial<CatalogSearch> & Pick<CatalogSearch, "limit">) {
  const params: Record<string, string | undefined> = {};
  for (const key of ["q", "lyrics", "artist", "album", "recordingType", "language", "instrumentation", "mood", "releaseFrom", "releaseTo", "sort"] as const) params[key] = query[key];
  if (query.limit !== 24) params.limit = String(query.limit);
  return params;
}

function searchPageHref(query: Partial<CatalogSearch> & Pick<CatalogSearch, "limit">, page: number) {
  const params = new URLSearchParams();
  for (const key of ["q", "lyrics", "artist", "album", "recordingType", "language", "instrumentation", "mood", "releaseFrom", "releaseTo", "sort"] as const) {
    const value = query[key];
    if (value !== undefined) params.set(key, value);
  }
  params.set("page", String(page));
  params.set("limit", String(query.limit));
  return `/search?${params.toString()}`;
}

export default async function SearchPage({ searchParams }: { searchParams: SearchParams }) {
  const x = (await getDictionary()).search;
  return <main className="subpage page-width search-page">
    <div className="section-kicker"><span>{x.kicker}</span><span className="kicker-line" /> {x.kickerNote}</div>
    <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> {x.eyebrow}</p><h1>{x.titleLine1}<br /><em>{x.titleLine2}</em></h1><p className="subpage-lede">{x.lede}</p></div>
    <Suspense fallback={<PageLoading variant="catalog" label={x.finding} />}><SearchResults searchParams={searchParams} /></Suspense>
  </main>;
}
