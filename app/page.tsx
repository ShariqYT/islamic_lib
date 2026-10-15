import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { ArrowRight, AudioLines, Headphones, Search, Sparkles } from "lucide-react";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { PlayTrackButton } from "@/app/player/play-track-button";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { listPublishedTracks, listTrendingTracks } from "@/lib/catalog/service";
import type { PlayerTrack } from "@/lib/player/types";

export const metadata = {
  title: "Discover nasheeds and listen with care",
  description: "Find a sound for this moment. Discover reviewed nasheeds, meet their artists, and listen to meaningful recordings.",
  alternates: { canonical: "/" },
};

async function HomeDiscovery() {
  await io();

  const [publishedResult, trendingResult] = await Promise.allSettled([
    listPublishedTracks(24),
    listTrendingTracks(12, 30),
  ]);
  const tracks: PlayerTrack[] = publishedResult.status === "fulfilled" ? publishedResult.value : [];
  const trending: PlayerTrack[] = trendingResult.status === "fulfilled" ? trendingResult.value : [];
  const feature = trending[0] ?? tracks[0] ?? null;
  const collection = trending.length ? trending : tracks;
  const anyUnavailable = [publishedResult, trendingResult].some((result) =>
    result.status === "rejected" && !(result.reason instanceof DatabaseConfigurationError),
  );
  const catalogUnconfigured = [publishedResult, trendingResult].some((result) =>
    result.status === "rejected" && result.reason instanceof DatabaseConfigurationError,
  );

  return (
    <main className="listen-home page-width">
      <section className="listen-welcome" aria-labelledby="home-title">
        <div className="listen-welcome-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> A quieter kind of discovery</p>
          <h1 id="home-title">Find a sound<br /><em>for this moment.</em></h1>
          <p className="listen-welcome-note">Thoughtful nasheeds, the words behind them, and the people who bring them to life.</p>
          <Link className="home-search-link" href="/search"><Search size={17} aria-hidden="true" /><span>Search nasheeds, artists, and lyrics</span><kbd>/</kbd></Link>
          <nav className="home-shortcuts" aria-label="Browse the library">
            <Link href="/explore"><AudioLines size={15} aria-hidden="true" /> All music</Link>
            <Link href="/trending"><Sparkles size={15} aria-hidden="true" /> Trending</Link>
            <Link href="/new-releases"><ArrowRight size={15} aria-hidden="true" /> New releases</Link>
            <Link href="/playlists"><Headphones size={15} aria-hidden="true" /> Playlists</Link>
          </nav>
        </div>

        {feature ? <article className="home-feature-card">
          <div className="home-feature-art-wrap">
            <CatalogArtwork src={feature.artworkUrl} title={feature.title} className="home-feature-art" />
            <span className="home-feature-halo" aria-hidden="true" />
          </div>
          <div className="home-feature-details">
            <span className="home-feature-label"><span className="eyebrow-dot" /> LISTENING SPOTLIGHT</span>
            <h2>{feature.title}</h2>
            <Link href={`/artists/${feature.primaryArtist.slug}`}>{feature.primaryArtist.name}</Link>
            <div className="home-feature-footer">
              <span>{feature.language} <span aria-hidden="true">·</span> {formatDuration(feature.durationSeconds)}</span>
              <PlayTrackButton track={feature} label="Play spotlight" className="home-feature-play" />
            </div>
          </div>
        </article> : <article className="home-feature-card home-feature-empty">
          <span className="home-empty-icon"><AudioLines size={28} aria-hidden="true" /></span>
          <div><span className="home-feature-label">THE LIBRARY IS GROWING</span><h2>{anyUnavailable ? "Your listening space is returning soon." : catalogUnconfigured ? "The collection is being connected." : "The first sounds are on their way."}</h2>
          <p>{anyUnavailable ? "Please come back in a little while." : "Reviewed recordings will appear here as the catalog opens."}</p></div>
          <Link className="home-feature-browse" href="/explore">Explore the library <ArrowRight size={15} /></Link>
        </article>}
      </section>

      <section className="home-music-section" aria-labelledby="home-trending-title">
        <div className="home-section-heading">
          <div><p className="section-kicker"><span>LISTEN NOW</span><span className="kicker-line" /> FROM THE COMMUNITY</p><h2 id="home-trending-title">Top nasheeds</h2></div>
          <Link href={trending.length ? "/trending" : "/explore"}>View collection <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
        {collection.length ? <ol className="home-track-list">
          {collection.slice(0, 7).map((track, index) => <li className="home-track-row" key={track.id}>
            <span className="home-track-rank">{String(index + 1).padStart(2, "0")}</span>
            <CatalogArtwork src={track.artworkUrl} title={track.title} className="home-track-art" />
            <div className="home-track-copy"><h3><Link href={`/tracks/${track.slug}`}>{track.title}</Link></h3><p><Link href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link><span> · {track.language}</span></p></div>
            <span className="home-track-duration">{formatDuration(track.durationSeconds)}</span>
            <PlayTrackButton track={track} label={`Play ${track.title}`} className="home-track-play" />
          </li>)}
        </ol> : <div className="home-catalog-note"><AudioLines size={20} aria-hidden="true" /><p>{anyUnavailable ? "Music is temporarily unavailable. Try again in a little while." : catalogUnconfigured ? "The catalog connection is being set up." : "There are no published tracks yet. We’ll put the first ones here as soon as they’re ready."}</p><Link href="/about">How the library works <ArrowRight size={15} /></Link></div>}
      </section>

      <section className="home-discovery-strip" aria-label="Explore more of NasheedLibrary">
        <div><span className="home-strip-icon"><Headphones size={20} aria-hidden="true" /></span><div><span>TAKE YOUR TIME</span><h2>Every listen starts somewhere.</h2><p>Explore by artist, language, and story. Find a track that meets you where you are.</p></div></div>
        <Link className="button button-dark" href="/explore">Explore all music <ArrowRight size={16} aria-hidden="true" /></Link>
      </section>
    </main>
  );
}

function HomeLoading() {
  return <main className="listen-home page-width home-loading" aria-busy="true" aria-label="Loading music">
    <div className="home-loading-welcome"><span className="skeleton-line skeleton-short" /><span className="skeleton-line skeleton-title" /><span className="skeleton-line skeleton-copy" /><span className="skeleton-block" /></div>
    <div className="home-loading-feature"><span className="skeleton-cover" /><span className="skeleton-line skeleton-short" /><span className="skeleton-line" /><span className="skeleton-line skeleton-copy" /></div>
    <div className="home-loading-list"><span className="skeleton-line skeleton-title" />{[1, 2, 3, 4].map((item) => <span className="skeleton-list-row" key={item} />)}</div>
  </main>;
}

export default function Home() {
  return <Suspense fallback={<HomeLoading />}><HomeDiscovery /></Suspense>;
}

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
