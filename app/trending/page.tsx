import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { listTrendingTracks } from "@/lib/catalog/service";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { Flame } from "lucide-react";
import { TrackCard, TrackList } from "@/app/ui/track-card";

export const metadata = {
  title: "Trending",
  description: "Listen to published nasheeds gaining attention on NasheedLibrary.",
  alternates: { canonical: "/trending" },
};

async function TrendingContent() {
  await io();
  let tracks: Awaited<ReturnType<typeof listTrendingTracks>> = [];
  let unavailable = false;
  let unconfigured = false;
  try {
    tracks = await listTrendingTracks(24, 30);
  } catch (error) {
    unconfigured = error instanceof DatabaseConfigurationError;
    unavailable = !unconfigured;
  }

  return (
    <main className="subpage page-width discovery-page">
      <div className="section-kicker"><span>DISCOVER</span><span className="kicker-line" /> LISTENING TRENDS</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> A shared listening pulse</p>
        <h1>What listeners<br /><em>return to.</em></h1>
        <p className="subpage-lede">Ranked by authenticated listens of at least 30 seconds or completed plays over the last 30 days.</p>
      </div>
      {unavailable || unconfigured ? <section className="catalog-empty">
        <span className="empty-label">{unconfigured ? "CATALOG IN SETUP" : "A MOMENT, PLEASE"}</span>
        <h2>{unconfigured ? "Listening trends are being connected." : "The chart is temporarily unavailable."}</h2>
        <p>{unconfigured ? "The public chart will appear when the catalog database is configured." : "Please try again in a little while."}</p>
      </section> : tracks.length ? <section className="track-section" aria-labelledby="trending-list-title">
        <header className="track-section-header">
          <div><h2 id="trending-list-title">Top recordings</h2><p>Last 30 days · published catalog only</p></div>
          <span className="ui-badge" data-tone="primary"><Flame size={13} aria-hidden="true" /> {tracks.length} trending now</span>
        </header>
        <TrackList label="Trending recordings">
          {tracks.map((track, index) => <li key={track.id}>
            <TrackCard
              track={track}
              position={index + 1}
              positionLabel={`Rank ${index + 1}`}
              highlight={index < 3}
              meta={<><strong>{track.plays.toLocaleString("en")}</strong><small>{track.plays === 1 ? "qualifying listen" : "qualifying listens"}</small></>}
            />
          </li>)}
        </TrackList>
      </section> : <section className="catalog-empty">
        <span className="empty-label">THE CHART IS JUST BEGINNING</span>
        <h2>No recent trends<br />to share yet.</h2>
        <p>The chart will grow as listeners spend time with published recordings. Only aggregated qualifying listens are counted.</p>
        <Link className="text-link dark-link" href="/explore">Explore published recordings <span aria-hidden="true">→</span></Link>
      </section>}
    </main>
  );
}

function Loading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function TrendingPage() {
  return <Suspense fallback={<Loading />}><TrendingContent /></Suspense>;
}
