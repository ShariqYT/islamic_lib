import type { Metadata } from "next";
import { PageLoading } from "@/app/ui/page-loading";
import { WebsiteStatsPanel } from "@/app/ui/website-stats";
import type { CSSProperties } from "react";
import { SeasonBanner } from "@/app/ui/season-banner";
import { StationArt } from "@/app/(site)/stations/station-art";
import { moodDetails, stationMoods } from "@/lib/catalog/sound";
import { getDictionary } from "@/lib/i18n/server";
import { fill } from "@/lib/i18n/fill";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { ArrowRight, AudioLines, BellRing, BookOpenText, Headphones, Search, TrendingUp } from "lucide-react";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { CollectionCard } from "@/app/ui/collection-card";
import { PlayTrackButton } from "@/app/player/play-track-button";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { cachedHomePublishedTracks, cachedHomeTrendingTracks, cachedHomeArtistCounts } from "@/lib/catalog/public-cache";
import type { PlayerTrack } from "@/lib/player/types";
import { pageMetadata } from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/",
    title: "Discover devotional recordings and listen with care",
    description: "Find a sound for this moment. Discover reviewed devotional recordings, meet their artists, and listen to meaningful words.",
  });
}

export async function HomeDiscovery() {
  await io();
  const t = await getDictionary();
  const h = t.home;

  const [publishedResult, trendingResult] = await Promise.allSettled([
    cachedHomePublishedTracks(24),
    cachedHomeTrendingTracks(12, 30),
  ]);
  const tracks: PlayerTrack[] = publishedResult.status === "fulfilled" ? publishedResult.value : [];
  const trending: PlayerTrack[] = trendingResult.status === "fulfilled" ? trendingResult.value : [];
  const feature = trending[0] ?? tracks[0] ?? null;
  const collection = trending.length ? trending : tracks;
  const primaryGrid = collection.slice(0, 8);
  const shownIds = new Set(primaryGrid.map((track) => track.id));
  const recentAdditions = tracks.filter((track) => !shownIds.has(track.id)).slice(0, 4);
  const artistCounts = new Map<string, { slug: string; name: string; count: number }>();
  for (const track of [...primaryGrid, ...recentAdditions]) {
    const slug = track.primaryArtist.slug?.trim();
    if (!slug) continue;
    const artist = artistCounts.get(slug);
    artistCounts.set(slug, artist
      ? { ...artist, count: artist.count + 1 }
      : { slug, name: track.primaryArtist.name, count: 1 });
  }
  const homeArtists = [...artistCounts.values()].slice(0, 4);
  const recordingCounts = await cachedHomeArtistCounts(homeArtists.map((artist) => artist.slug)).catch(() => ({} as Record<string, number>));
  const anyUnavailable = [publishedResult, trendingResult].some((result) =>
    result.status === "rejected" && !(result.reason instanceof DatabaseConfigurationError),
  );
  const catalogUnconfigured = [publishedResult, trendingResult].some((result) =>
    result.status === "rejected" && result.reason instanceof DatabaseConfigurationError,
  );

  return (
    <main className="discovery-home page-width">
      <div className="discovery-topline"><span><span className="eyebrow-dot" /> {h.topline}</span><span>{h.toplineNote}</span></div>
      <SeasonBanner />
      <section className="discovery-hero" aria-labelledby="home-title">
        <div className="discovery-intro">
          <p className="discovery-eyebrow">{h.eyebrow}</p>
          <h1 id="home-title">{h.titleLine1}<br /><em>{h.titleLine2}</em></h1>
          <p className="discovery-description">{h.description}</p>
          <div className="discovery-actions"><Link prefetch={false} className="button button-dark" href="/explore"><Headphones size={17} /> {h.findYourSound} <ArrowRight size={17} /></Link><Link prefetch={false} className="discovery-text-link" href="/about">{h.whyHere} <ArrowRight size={15} /></Link></div>
          <div className="discovery-promise"><span className="discovery-wave"><AudioLines size={21} /></span><span>{h.promiseLine1}<br /><strong>{h.promiseLine2}</strong></span></div>
        </div>
        <div className="discovery-art" aria-label={h.artLabel} data-motion="parallax" data-speed="0.06">
          <div className="sound-orbit orbit-one" aria-hidden="true" /><div className="sound-orbit orbit-two" aria-hidden="true" />
          <span className="floating-tag">{h.floatingTag}</span>
          <div className="sound-disc" aria-hidden="true"><div className="disc-label"><AudioLines size={45} strokeWidth={1.4} /><span>ISLAMIC<br />LIB</span><i /></div></div>
          {feature?.artworkUrl ? <div className="home-hero-artwork-wrap" aria-hidden="true"><CatalogArtwork src={feature.artworkUrl} title={feature.title} className="home-hero-artwork" /></div> : null}
          {feature ? (
            <div className="glass-listening-card">
              <div className="listening-card-top"><span className="live-dot" /> {h.spotlightKicker} · {feature.language.toUpperCase()} <Headphones size={16} /></div>
              <div className="home-feature-identity">
                <Link prefetch={false} className="home-feature-art-link" href={`/tracks/${feature.slug}`} tabIndex={-1} aria-hidden="true"><CatalogArtwork src={feature.artworkUrl} title={feature.title} className="home-feature-art" /></Link>
                <div><h2><Link prefetch={false} href={`/tracks/${feature.slug}`}>{feature.title}</Link></h2>
                <p className="listening-card-artist"><Link prefetch={false} href={`/artists/${feature.primaryArtist.slug}`}>{feature.primaryArtist.name}</Link> · {formatDuration(feature.durationSeconds)}</p></div>
              </div>
              <div className="sound-visualizer" aria-hidden="true">{Array.from({ length: 32 }, (_, i) => <i key={i} style={{ height: `${12 + ((i * 17 + 9) % 37)}px`, animationDelay: `${i * -0.13}s` }} />)}</div>
              <div className="listening-card-footer">
                <Link prefetch={false} href={`/tracks/${feature.slug}`}>{h.openRecording} <ArrowRight size={15} /></Link>
                <PlayTrackButton track={feature} label={fill(t.common.playTitle, { title: feature.title })} className="home-feature-play" />
              </div>
            </div>
          ) : (
            <div className="glass-listening-card"><div className="listening-card-top"><span className="live-dot" /> {h.dailyReset} <Headphones size={16} /></div><h2>{h.closerLine1}<br />{h.closerLine2}</h2><div className="sound-visualizer" aria-hidden="true">{Array.from({ length: 32 }, (_, i) => <i key={i} style={{ height: `${12 + ((i * 17 + 9) % 37)}px`, animationDelay: `${i * -0.13}s` }} />)}</div><Link prefetch={false} href="/explore">{t.footer.findNextListen} <span><ArrowRight size={18} /></span></Link></div>
          )}
          <span className="floating-note">{h.floatingNote}</span>
        </div>
      </section>

      <nav className="discovery-browse" aria-label={h.browseLabel}>
        <div><span className="discovery-eyebrow">{h.browseEyebrow}</span><h2>{h.browseTitle}</h2></div>
        <Link prefetch={false} href="/explore"><AudioLines size={19} /><span>{h.allRecordings}</span><ArrowRight size={15} /></Link>
        <Link prefetch={false} href="/trending"><TrendingUp size={19} /><span>{h.trendingNow}</span><ArrowRight size={15} /></Link>
        <Link prefetch={false} href="/new-releases"><ArrowRight size={19} /><span>{h.freshReleases}</span><ArrowRight size={15} /></Link>
        <Link prefetch={false} href="/playlists"><Headphones size={19} /><span>{h.playlists}</span><ArrowRight size={15} /></Link>
      </nav>

      <section className="discovery-recordings" aria-labelledby="home-trending-title">
        <div className="discovery-section-heading"><div><p className="discovery-eyebrow">{h.trendingEyebrow}</p><h2 id="home-trending-title">{h.trendingTitle}<span>.</span></h2></div><Link prefetch={false} href={trending.length ? "/trending" : "/explore"}>{h.viewAllRecordings} <ArrowRight size={16} /></Link></div>
        {primaryGrid.length ? <div className="discovery-track-grid">{primaryGrid.map((track) => <article className="discovery-track" key={track.id}><div className="discovery-track-cover"><Link prefetch={false} href={`/tracks/${track.slug}`}><CatalogArtwork src={track.artworkUrl} title={track.title} className="discovery-track-art" /></Link><PlayTrackButton track={track} label={fill(t.common.playTitle, { title: track.title })} className="home-feature-play" /></div><span className="discovery-track-language">{track.language} · {formatDuration(track.durationSeconds)}</span><h3><Link prefetch={false} href={`/tracks/${track.slug}`}>{track.title}</Link></h3><Link prefetch={false} href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link></article>)}</div> : <div className="discovery-empty"><span className="discovery-empty-symbol"><AudioLines size={30} /></span><div><span className="discovery-eyebrow">{h.emptyEyebrow}</span><h3>{anyUnavailable ? h.emptyPause : h.emptyShaping}</h3><p>{anyUnavailable ? h.emptyPauseBody : catalogUnconfigured ? h.emptyConnecting : h.emptyComing}</p></div><Link prefetch={false} href="/about">{h.getToKnow} <ArrowRight size={16} /></Link></div>}
      </section>

      {recentAdditions.length > 0 && (
        <section className="discovery-recordings discovery-recent" aria-labelledby="home-recent-title">
          <div className="discovery-section-heading"><div><p className="discovery-eyebrow">{h.recentEyebrow}</p><h2 id="home-recent-title">{h.recentTitle}<span>.</span></h2></div><Link prefetch={false} href="/explore">{h.browseCatalog} <ArrowRight size={16} /></Link></div>
          <div className="discovery-track-grid">{recentAdditions.map((track) => <article className="discovery-track" key={track.id}><div className="discovery-track-cover"><Link prefetch={false} href={`/tracks/${track.slug}`}><CatalogArtwork src={track.artworkUrl} title={track.title} className="discovery-track-art" /></Link><PlayTrackButton track={track} label={fill(t.common.playTitle, { title: track.title })} className="home-feature-play" /></div><span className="discovery-track-language">{track.language} · {formatDuration(track.durationSeconds)}</span><h3><Link prefetch={false} href={`/tracks/${track.slug}`}>{track.title}</Link></h3><Link prefetch={false} href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link></article>)}</div>
        </section>
      )}

      {homeArtists.length > 0 && (
        <section className="discovery-recordings discovery-artists" aria-labelledby="home-artists-title">
          <div className="discovery-section-heading">
            <div>
              <p className="discovery-eyebrow">{h.artistsEyebrow}</p>
              <h2 id="home-artists-title">{h.artistsTitle}<span>.</span></h2>
            </div>
          </div>
          <ul className="discovery-artist-grid" aria-label={h.artistsTitle}>
            {homeArtists.map((artist) => (
              <li key={artist.slug}>
                <CollectionCard
                  kind="artist"
                  href={`/artists/${encodeURIComponent(artist.slug)}`}
                  title={artist.name}
                  artworkUrls={[...primaryGrid, ...recentAdditions].filter((track) => track.primaryArtist.slug === artist.slug).map((track) => track.artworkUrl)}
                  meta={recordingCounts[artist.slug] === undefined ? undefined : fill(recordingCounts[artist.slug] === 1 ? h.artistOneRecording : h.artistRecordings, { count: recordingCounts[artist.slug] })}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {feature && <section className="discovery-spotlight" aria-label={h.spotlightLabel}><Link prefetch={false} href={`/tracks/${feature.slug}`}><CatalogArtwork src={feature.artworkUrl} title={feature.title} className="discovery-spotlight-art" /></Link><div><p className="discovery-eyebrow">{h.spotlightEyebrow}</p><h2><Link prefetch={false} href={`/tracks/${feature.slug}`}>{feature.title}</Link></h2><p><Link prefetch={false} href={`/artists/${feature.primaryArtist.slug}`}>{feature.primaryArtist.name}</Link> · {feature.language} · {formatDuration(feature.durationSeconds)}</p></div><PlayTrackButton track={feature} label={h.playSpotlight} className="home-feature-play" /></section>}
      <section className="discovery-stations" aria-labelledby="home-stations-title">
        <div className="discovery-section-heading"><div><p className="discovery-eyebrow">{h.stationsEyebrow}</p><h2 id="home-stations-title">{h.stationsTitle}<span>.</span></h2></div><Link prefetch={false} href="/stations">{h.allStations} <ArrowRight size={16} /></Link></div>
        <ul className="discovery-station-row">
          {stationMoods.map((mood) => <li key={mood}><Link prefetch={false} className="discovery-station" href={`/stations/${moodDetails[mood].slug}`} style={{ "--mood-a": moodDetails[mood].colors[0], "--mood-b": moodDetails[mood].colors[1] } as CSSProperties}><StationArt mood={mood} /><span><strong>{t.stations.moods[mood].title}</strong><small>{t.stations.moods[mood].description}</small></span></Link></li>)}
        </ul>
      </section>
      <section className="discovery-companions" aria-label={h.companionsLabel}>
        <Link prefetch={false} className="discovery-companion discovery-companion-quran" href="/quran">
          <span className="discovery-companion-art quran-text" lang="ar" dir="rtl" aria-hidden="true">ٱلْقُرْآن</span>
          <span className="discovery-eyebrow"><BookOpenText size={13} aria-hidden="true" /> {h.quranEyebrow}</span>
          <strong>{h.quranTitle}</strong>
          <span>{h.quranBody}</span>
          <span className="discovery-companion-link">{h.quranLink} <ArrowRight size={15} aria-hidden="true" /></span>
        </Link>
        <Link prefetch={false} className="discovery-companion discovery-companion-reminders" href="/reminders">
          <span className="discovery-companion-art" aria-hidden="true"><BellRing size={64} strokeWidth={1.1} /></span>
          <span className="discovery-eyebrow">{h.remindersEyebrow}</span>
          <strong>{h.remindersTitle}</strong>
          <span>{h.remindersBody}</span>
          <span className="discovery-companion-link">{h.remindersLink} <ArrowRight size={15} aria-hidden="true" /></span>
        </Link>
      </section>

      <section id="website-statistics" className="home-website-stats" aria-labelledby="home-statistics-title">
        <div className="discovery-section-heading"><div><p className="discovery-eyebrow">OUR COMMUNITY</p><h2 id="home-statistics-title">IslamicLib in numbers<span>.</span></h2><p>Recorded activity and the catalog we share together.</p></div></div>
        <Suspense fallback={<p role="status">Loading statistics…</p>}><WebsiteStatsPanel /></Suspense>
      </section>

      <section className="discovery-statement" aria-label={h.statementLabel}>
        <p data-motion="words-scrub">{h.statement}</p>
      </section>

      <section className="discovery-invitation"><div className="discovery-invitation-icon"><Headphones size={35} strokeWidth={1} /></div><div><p className="discovery-eyebrow">{h.invitationEyebrow}</p><h2>{h.invitationLine1}<br /><em>{h.invitationLine2}</em></h2><p>{h.invitationBody}</p></div><Link prefetch={false} className="button" href="/creators">{h.meetVoices} <ArrowRight size={16} /></Link></section>
      <Link prefetch={false} className="discovery-search" href="/search"><Search size={19} /><span>{h.searchPrompt}</span><ArrowRight size={18} /></Link>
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
