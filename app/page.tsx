import { PageLoading } from "@/app/ui/page-loading";
import type { CSSProperties } from "react";
import { SeasonBanner } from "@/app/ui/season-banner";
import { StationArt } from "@/app/stations/station-art";
import { moodDetails, stationMoods } from "@/lib/catalog/sound";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { ArrowRight, AudioLines, BellRing, BookOpenText, Headphones, Search, Sparkles } from "lucide-react";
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

export async function HomeDiscovery() {
  await io();

  const [publishedResult, trendingResult] = await Promise.allSettled([
    listPublishedTracks(24),
    listTrendingTracks(12, 30),
  ]);
  const tracks: PlayerTrack[] = publishedResult.status === "fulfilled" ? publishedResult.value : [];
  const trending: PlayerTrack[] = trendingResult.status === "fulfilled" ? trendingResult.value : [];
  const feature = trending[0] ?? tracks[0] ?? null;
  const collection = trending.length ? trending : tracks;
  const primaryGrid = collection.slice(0, 8);
  const shownIds = new Set(primaryGrid.map((track) => track.id));
  const recentAdditions = tracks.filter((track) => !shownIds.has(track.id)).slice(0, 4);
  const anyUnavailable = [publishedResult, trendingResult].some((result) =>
    result.status === "rejected" && !(result.reason instanceof DatabaseConfigurationError),
  );
  const catalogUnconfigured = [publishedResult, trendingResult].some((result) =>
    result.status === "rejected" && result.reason instanceof DatabaseConfigurationError,
  );

  return (
    <main className="discovery-home page-width">
      <div className="discovery-topline"><span><span className="eyebrow-dot" /> YOUR SPACE. YOUR PACE.</span><span>Discover something that stays with you.</span></div>
      <SeasonBanner />
      <section className="discovery-hero" aria-labelledby="home-title">
        <div className="discovery-intro">
          <p className="discovery-eyebrow">✦  TUNE OUT THE NOISE. TUNE INTO YOU.</p>
          <h1 id="home-title">Find a sound<br /><em>for this moment.</em></h1>
          <p className="discovery-description">Your daily reset starts here. Discover meaningful nasheeds, find your favorite voices, and make a little room for what matters.</p>
          <div className="discovery-actions"><Link className="button button-dark" href="/explore"><Headphones size={17} /> Find your sound <ArrowRight size={17} /></Link><Link className="discovery-text-link" href="/about">Why we’re here <ArrowRight size={15} /></Link></div>
          <div className="discovery-promise"><span className="discovery-wave"><AudioLines size={21} /></span><span>Real voices. Meaningful words.<br /><strong>A whole different kind of listening.</strong></span></div>
        </div>
        <div className="discovery-art" aria-label="A space for intentional listening" data-motion="parallax" data-speed="0.06">
          <div className="sound-orbit orbit-one" aria-hidden="true" /><div className="sound-orbit orbit-two" aria-hidden="true" />
          <span className="floating-tag"><Sparkles size={14} /> Less noise. More soul.</span>
          <div className="sound-disc" aria-hidden="true"><div className="disc-label"><AudioLines size={45} strokeWidth={1.4} /><span>NASHEED<br />LIBRARY</span><i /></div></div>
          {feature ? (
            <div className="glass-listening-card">
              <div className="listening-card-top"><span className="live-dot" /> SPOTLIGHT NASHEED · {feature.language.toUpperCase()} <Headphones size={16} /></div>
              <h2><Link href={`/tracks/${feature.slug}`}>{feature.title}</Link></h2>
              <p className="listening-card-artist"><Link href={`/artists/${feature.primaryArtist.slug}`}>{feature.primaryArtist.name}</Link> · {formatDuration(feature.durationSeconds)}</p>
              <div className="sound-visualizer" aria-hidden="true">{Array.from({ length: 32 }, (_, i) => <i key={i} style={{ height: `${12 + ((i * 17 + 9) % 37)}px`, animationDelay: `${i * -0.13}s` }} />)}</div>
              <div className="listening-card-footer">
                <Link href={`/tracks/${feature.slug}`}>Open recording & lyrics <ArrowRight size={15} /></Link>
                <PlayTrackButton track={feature} label={`Play ${feature.title}`} className="home-feature-play" />
              </div>
            </div>
          ) : (
            <div className="glass-listening-card"><div className="listening-card-top"><span className="live-dot" /> YOUR DAILY RESET <Headphones size={16} /></div><h2>A little closer.<br />A little calmer.</h2><div className="sound-visualizer" aria-hidden="true">{Array.from({ length: 32 }, (_, i) => <i key={i} style={{ height: `${12 + ((i * 17 + 9) % 37)}px`, animationDelay: `${i * -0.13}s` }} />)}</div><Link href="/explore">Find your next listen <span><ArrowRight size={18} /></span></Link></div>
          )}
          <span className="floating-note"><span>✦</span> Good for your soul.</span>
        </div>
      </section>

      <section className="discovery-statement" aria-label="What NasheedLibrary is for">
        <p data-motion="words-scrub">Real voices and meaningful words. Every recording reviewed with care, every lyric in its own script, and a quiet corner for the Qur&apos;an and your daily reminders. A whole different kind of listening.</p>
      </section>

      <nav className="discovery-browse" aria-label="Browse the library">
        <div><span className="discovery-eyebrow">PICK YOUR NEXT CHAPTER</span><h2>Follow your curiosity.</h2></div>
        <Link href="/explore"><AudioLines size={19} /><span>All nasheeds</span><ArrowRight size={15} /></Link>
        <Link href="/trending"><Sparkles size={19} /><span>Trending now</span><ArrowRight size={15} /></Link>
        <Link href="/new-releases"><ArrowRight size={19} /><span>Fresh releases</span><ArrowRight size={15} /></Link>
        <Link href="/playlists"><Headphones size={19} /><span>Playlists</span><ArrowRight size={15} /></Link>
      </nav>

      <section className="discovery-music" aria-labelledby="home-trending-title">
        <div className="discovery-section-heading"><div><p className="discovery-eyebrow">ON REPEAT, FOR A REASON</p><h2 id="home-trending-title">Your next obsession<span>.</span></h2></div><Link href={trending.length ? "/trending" : "/explore"}>View all nasheeds <ArrowRight size={16} /></Link></div>
        {primaryGrid.length ? <div className="discovery-track-grid">{primaryGrid.map((track) => <article className="discovery-track" key={track.id}><div className="discovery-track-cover"><Link href={`/tracks/${track.slug}`}><CatalogArtwork src={track.artworkUrl} title={track.title} className="discovery-track-art" /></Link><PlayTrackButton track={track} label={`Play ${track.title}`} className="home-feature-play" /></div><span className="discovery-track-language">{track.language} · {formatDuration(track.durationSeconds)}</span><h3><Link href={`/tracks/${track.slug}`}>{track.title}</Link></h3><Link href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link></article>)}</div> : <div className="discovery-empty"><span className="discovery-empty-symbol"><AudioLines size={30} /></span><div><span className="discovery-eyebrow">GOOD THINGS TAKE A LITTLE CARE</span><h3>{anyUnavailable ? "A brief pause in the music." : "A new collection is taking shape."}</h3><p>{anyUnavailable ? "The recordings are temporarily unavailable. Please try again in a little while." : catalogUnconfigured ? "We’re connecting the library. Reviewed nasheeds will appear here when the catalog is ready." : "Our first reviewed recordings are on their way. Come back soon to find your next listen."}</p></div><Link href="/about">Get to know the library <ArrowRight size={16} /></Link></div>}
      </section>

      {recentAdditions.length > 0 && (
        <section className="discovery-music discovery-recent" aria-labelledby="home-recent-title">
          <div className="discovery-section-heading"><div><p className="discovery-eyebrow">FRESH FROM REVIEW</p><h2 id="home-recent-title">Newly added nasheeds<span>.</span></h2></div><Link href="/explore">Browse full catalog <ArrowRight size={16} /></Link></div>
          <div className="discovery-track-grid">{recentAdditions.map((track) => <article className="discovery-track" key={track.id}><div className="discovery-track-cover"><Link href={`/tracks/${track.slug}`}><CatalogArtwork src={track.artworkUrl} title={track.title} className="discovery-track-art" /></Link><PlayTrackButton track={track} label={`Play ${track.title}`} className="home-feature-play" /></div><span className="discovery-track-language">{track.language} · {formatDuration(track.durationSeconds)}</span><h3><Link href={`/tracks/${track.slug}`}>{track.title}</Link></h3><Link href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link></article>)}</div>
        </section>
      )}

      {feature && <section className="discovery-spotlight" aria-label="Featured recording"><Link href={`/tracks/${feature.slug}`}><CatalogArtwork src={feature.artworkUrl} title={feature.title} className="discovery-spotlight-art" /></Link><div><p className="discovery-eyebrow">IN THE LISTENING SPOTLIGHT</p><h2><Link href={`/tracks/${feature.slug}`}>{feature.title}</Link></h2><p><Link href={`/artists/${feature.primaryArtist.slug}`}>{feature.primaryArtist.name}</Link> · {feature.language} · {formatDuration(feature.durationSeconds)}</p></div><PlayTrackButton track={feature} label="Play spotlight" className="home-feature-play" /></section>}
      <section className="discovery-stations" aria-labelledby="home-stations-title">
        <div className="discovery-section-heading"><div><p className="discovery-eyebrow">MOOD STATIONS</p><h2 id="home-stations-title">Press play on a feeling<span>.</span></h2></div><Link href="/stations">All stations <ArrowRight size={16} /></Link></div>
        <ul className="discovery-station-row">
          {stationMoods.map((mood) => <li key={mood}><Link className="discovery-station" href={`/stations/${moodDetails[mood].slug}`} style={{ "--mood-a": moodDetails[mood].colors[0], "--mood-b": moodDetails[mood].colors[1] } as CSSProperties}><StationArt mood={mood} /><span><strong>{moodDetails[mood].title}</strong><small>{moodDetails[mood].description}</small></span></Link></li>)}
        </ul>
      </section>
      <section className="discovery-companions" aria-label="Beyond nasheeds">
        <Link className="discovery-companion discovery-companion-quran" href="/quran">
          <span className="discovery-companion-art quran-text" lang="ar" dir="rtl" aria-hidden="true">ٱلْقُرْآن</span>
          <span className="discovery-eyebrow"><BookOpenText size={13} aria-hidden="true" /> THE NOBLE QUR&apos;AN</span>
          <strong>Read, listen and reflect.</strong>
          <span>All 114 surahs with translations in ten languages and verse-by-verse recitation.</span>
          <span className="discovery-companion-link">Open the Qur&apos;an <ArrowRight size={15} aria-hidden="true" /></span>
        </Link>
        <Link className="discovery-companion discovery-companion-reminders" href="/reminders">
          <span className="discovery-companion-art" aria-hidden="true"><BellRing size={64} strokeWidth={1.1} /></span>
          <span className="discovery-eyebrow"><Sparkles size={13} aria-hidden="true" /> REMINDERS &amp; VERSES</span>
          <strong>A daily verse, prayer times and gentle nudges.</strong>
          <span>Set reminders for adhkar, reading or a mindful nasheed break — they follow you everywhere.</span>
          <span className="discovery-companion-link">Set a reminder <ArrowRight size={15} aria-hidden="true" /></span>
        </Link>
      </section>

      <section className="discovery-invitation"><div className="discovery-invitation-icon"><Headphones size={35} strokeWidth={1} /></div><div><p className="discovery-eyebrow">MORE CONNECTION. LESS SCROLLING.</p><h2>More than a playlist.<br /><em>A moment for yourself.</em></h2><p>Discover the voices, the stories, and the words behind every recording.</p></div><Link className="button" href="/creators">Meet the voices <ArrowRight size={16} /></Link></section>
      <Link className="discovery-search" href="/search"><Search size={19} /><span>Looking for something? Search nasheeds, artists, and lyrics</span><ArrowRight size={18} /></Link>
    </main>
  );
}

function HomeLoading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function Home() {
  return <Suspense fallback={<HomeLoading />}><HomeDiscovery /></Suspense>;
}

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
