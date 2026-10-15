import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { ArrowRight, AudioLines, Search } from "lucide-react";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { searchPublishedTracks } from "@/lib/catalog/service";
import { ExploreTrackFeed } from "@/app/explore/explore-track-feed";

export const metadata = {
  title: "Explore nasheeds",
  description: "Browse reviewed nasheeds across languages, meet their artists, and find your next meaningful listen.",
  alternates: { canonical: "/explore" },
};

async function ExploreContent() {
  await io();
  let pageData: Awaited<ReturnType<typeof searchPublishedTracks>> = { items: [], page: 1, limit: 24, total: 0, pages: 0 };
  let unavailable = false;
  let unconfigured = false;
  try {
    pageData = await searchPublishedTracks({ sort: "recent", page: 1, limit: 24 });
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
      <header className="explore-results-heading"><div><p className="section-kicker"><span>THE PUBLIC CATALOG</span><span className="kicker-line" /> READY WHEN YOU ARE</p><h2 id="explore-results-title">A good place to begin</h2></div><span className="explore-result-total">{pageData.total ? `${pageData.total.toLocaleString()} recordings` : "A growing collection"}</span></header>
      {pageData.items.length ? <ExploreTrackFeed initialPage={pageData} /> : <section className="catalog-empty explore-empty" aria-labelledby="explore-empty-title">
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
  return <main className="explore-page page-width" aria-busy="true"><div className="explore-intro"><div><p className="eyebrow">THE NASHEEDLIBRARY COLLECTION</p><h1>Discover your<br /><em>next listen.</em></h1></div></div><section className="explore-skeleton"><span /><span /><span /><span /></section></main>;
}

export default function ExplorePage() {
  return <Suspense fallback={<ExploreLoading />}><ExploreContent /></Suspense>;
}
