import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { ArrowRight, AudioLines, Search } from "lucide-react";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { countPublishedTracksByLanguage, searchPublishedTracks } from "@/lib/catalog/service";
import { catalogLanguages } from "@/lib/validation/catalog";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import { Pagination } from "@/app/ui/pagination";
import { parsePageParam } from "@/lib/ui/page-window";

export const metadata = {
  title: "Explore nasheeds",
  description: "Browse reviewed nasheeds across languages, meet their artists, and find your next meaningful listen.",
  alternates: { canonical: "/explore" },
};

type Props = { searchParams: Promise<{ page?: string | string[]; language?: string | string[] }> };
const perPage = 24;
type CatalogLanguage = (typeof catalogLanguages)[number];
const isCatalogLanguage = (value?: string): value is CatalogLanguage => catalogLanguages.some((language) => language === value);

async function ExploreContent({ searchParams }: Props) {
  await io();
  const params = await searchParams;
  const page = parsePageParam(params.page);
  const rawLanguage = Array.isArray(params.language) ? params.language[0] : params.language;
  const language = isCatalogLanguage(rawLanguage) ? rawLanguage : undefined;
  let pageData: Awaited<ReturnType<typeof searchPublishedTracks>> = { items: [], page, limit: perPage, total: 0, pages: 0 };
  let languageCounts: Awaited<ReturnType<typeof countPublishedTracksByLanguage>> = [];
  let unavailable = false;
  let unconfigured = false;
  try {
    [pageData, languageCounts] = await Promise.all([
      searchPublishedTracks({ sort: "recent", page, limit: perPage, language }),
      countPublishedTracksByLanguage().catch(() => []),
    ]);
  } catch (error) {
    unavailable = !(error instanceof DatabaseConfigurationError);
    unconfigured = error instanceof DatabaseConfigurationError;
  }

  return <main className="explore-page page-width">
    <section className="explore-intro" aria-labelledby="explore-title">
      <div><p className="eyebrow"><span className="eyebrow-dot" /> THE NASHEEDLIBRARY COLLECTION</p><h1 id="explore-title">Explore a sound<br /><em>that moves you.</em></h1>
        <p>Reviewed recordings, thoughtful credits, and the words behind every listen. Start with what feels right today.</p>
        <Link className="explore-search-link" href="/search"><Search size={17} aria-hidden="true" /><span>Search by title, artist, or lyric</span><ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
      <aside className="explore-side-note"><span className="explore-note-icon"><AudioLines size={21} aria-hidden="true" /></span><strong>Listen with care.</strong><span>Every public recording has been reviewed before joining the collection.</span><Link href="/about">How our review works <ArrowRight size={14} aria-hidden="true" /></Link></aside>
    </section>
    <nav className="explore-filter-pills" aria-label="Explore collections">
      <Link className="is-active" href="/explore" aria-current="page">All music</Link><Link href="/trending">Trending</Link><Link href="/new-releases">New releases</Link><Link href="/playlists">Playlists</Link><Link href="/creators">Creators</Link>
    </nav>
    <section className="explore-results" aria-labelledby="explore-results-title">
      <header className="explore-results-heading"><div><p className="section-kicker"><span>THE PUBLIC CATALOG</span><span className="kicker-line" /> READY WHEN YOU ARE</p><h2 id="explore-results-title">{language ? `${language} recordings` : "A good place to begin"}</h2></div><span className="explore-result-total">{pageData.total ? `${pageData.total.toLocaleString("en")} ${pageData.total === 1 ? "recording" : "recordings"}` : "A growing collection"}</span></header>
      {languageCounts.length > 1 ? <nav className="explore-language-filter" aria-label="Filter by language">
        <Link className="ui-chip" href="/explore#explore-results-title" aria-current={!language ? "page" : undefined}>All languages</Link>
        {languageCounts.map((entry) => <Link key={entry.language} className="ui-chip" href={`/explore?language=${encodeURIComponent(entry.language)}#explore-results-title`} aria-current={language === entry.language ? "page" : undefined}>{entry.language}<span className="explore-language-count">{entry.count.toLocaleString("en")}</span></Link>)}
      </nav> : null}
      {pageData.items.length ? <>
        <TrackList label={language ? `${language} recordings` : "Published recordings"} layout="grid">
          {pageData.items.map((track, index) => <li key={track.id}><TrackCard track={track} position={(pageData.page - 1) * pageData.limit + index + 1} /></li>)}
        </TrackList>
        <Pagination href="/explore" page={pageData.page} pages={pageData.pages} label="Explore" params={{ language }} total={pageData.total} noun={["recording", "recordings"]} anchor="explore-results-title" />
      </> : pageData.total > 0 ? <section className="catalog-empty explore-empty" aria-labelledby="explore-empty-title">
        <span className="explore-empty-icon"><AudioLines size={25} aria-hidden="true" /></span>
        <span className="empty-label">END OF THE LIST</span>
        <h2 id="explore-empty-title">This page is past the last recording.</h2>
        <p>The collection has {pageData.pages.toLocaleString("en")} {pageData.pages === 1 ? "page" : "pages"} right now.</p>
        <Link className="button button-outline" href={language ? `/explore?language=${encodeURIComponent(language)}` : "/explore"}>Back to the first page <ArrowRight size={15} /></Link>
      </section> : <section className="catalog-empty explore-empty" aria-labelledby="explore-empty-title">
        <span className="explore-empty-icon"><AudioLines size={25} aria-hidden="true" /></span>
        <span className="empty-label">{unavailable ? "A MOMENT, PLEASE" : unconfigured ? "CATALOG IN SETUP" : "A NOTE FROM THE LIBRARY"}</span>
        <h2 id="explore-empty-title">{unavailable ? "The collection is taking a short pause." : unconfigured ? "The library is being connected." : "The first recordings are on their way."}</h2>
        <p>{unavailable ? "Please try again in a little while." : unconfigured ? "Published recordings will appear as soon as the catalog is connected." : "Reviewed nasheeds will appear here as the collection opens."}</p>
        <Link className="button button-outline" href="/about">Learn about the library <ArrowRight size={15} /></Link>
      </section>}
    </section>
  </main>;
}

function ExploreLoading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function ExplorePage(props: Props) {
  return <Suspense fallback={<ExploreLoading />}><ExploreContent {...props} /></Suspense>;
}
