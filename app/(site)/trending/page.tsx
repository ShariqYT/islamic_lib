import { ArrowRight as UiArrowRight } from "lucide-react";
import type { Metadata } from "next";
import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { listTrendingTracksPage } from "@/lib/catalog/service";
import { Pagination } from "@/app/ui/pagination";
import { parsePageParam } from "@/lib/ui/page-window";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { Flame, Headphones, ArrowUpRight, CalendarDays, Radio } from "lucide-react";
import { ArtworkStack } from "@/app/ui/collection-card";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import { pageMetadata } from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/trending",
    title: "Trending",
    description: "Listen to published nasheeds gaining attention on IslamicLib.",
  });
}

type Props = { searchParams: Promise<{ page?: string | string[] }> };
const perPage = 20;
const chartSize = 100;

async function TrendingContent({ searchParams }: Props) {
  await io();
  const page = parsePageParam((await searchParams).page, chartSize / perPage);
  let chart: Awaited<ReturnType<typeof listTrendingTracksPage>> = { items: [], page, limit: perPage, total: 0, pages: 0 };
  let unavailable = false;
  let unconfigured = false;
  try {
    chart = await listTrendingTracksPage(page, perPage, 30, chartSize);
  } catch (error) {
    unconfigured = error instanceof DatabaseConfigurationError;
    unavailable = !unconfigured;
  }

  return (
    <main className="subpage page-width discovery-page trending-page">
      <div className="section-kicker"><span>DISCOVER</span><span className="kicker-line" /> LISTENING TRENDS</div>
      <section className="trending-hero" aria-labelledby="trending-title">
        <div className="trending-hero-copy">
          <p className="trending-overline"><span className="trending-live-dot" /> THE LISTENING CHART <span> / </span> 30 DAYS</p>
          <h1 id="trending-title">What listeners<br /><em>return to.</em></h1>
          <p className="trending-intro">Discover the recordings finding their way into listeners’ days, ranked by recent listening.</p>
          <a href="#trending-chart" className="trending-hero-link">Explore the chart <span><ArrowRightIcon /></span></a>
        </div>
        <div className="trending-pulse" aria-hidden="true">
          <div className="trending-pulse-top"><span>THE LISTENING PULSE</span><Radio size={17} /></div>
          {chart.items.some((track) => track.artworkUrl) ? <ArtworkStack size="lg" title="Trending recordings" urls={chart.items.map((track) => track.artworkUrl)} /> : <div className="trending-pulse-art"><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /></div>}
          <div className="trending-pulse-bottom"><span>LISTENING, TOGETHER</span><span>01 — 30</span></div>
        </div>
      </section>
      <div className="trending-context" id="trending-chart">
        <div><CalendarDays size={17} aria-hidden="true" /><span><strong>A rolling 30 days</strong><small>Based on recent listening</small></span></div>
        <div><Headphones size={17} aria-hidden="true" /><span><strong>Made by listeners</strong><small>Ranked by qualifying listens</small></span></div>
        <Link href="/explore">Explore the full catalog <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>
      {unavailable || unconfigured ? <section className="catalog-empty trending-empty">
        <div className="trending-empty-icon"><Radio size={24} aria-hidden="true" /></div>
        <span className="empty-label">{unconfigured ? "CATALOG IN SETUP" : "A MOMENT, PLEASE"}</span>
        <h2>{unconfigured ? "Listening trends are being connected." : "The chart is temporarily unavailable."}</h2>
        <p>Please try again in a little while, or discover something in the catalog.</p>
        <Link className="trending-empty-link" href="/explore">Explore recordings <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </section> : chart.items.length ? <section className="track-section" aria-labelledby="trending-list-title">
        <header className="track-section-header">
          <div><span className="trending-section-label">THE CHART</span><h2 id="trending-list-title">Top recordings</h2><p>Last 30 days · published catalog only{chart.pages > 1 ? ` · ranks ${(chart.page - 1) * chart.limit + 1}–${(chart.page - 1) * chart.limit + chart.items.length}` : ""}</p></div>
          <span className="ui-badge" data-tone="primary"><Flame size={13} aria-hidden="true" /> {chart.total} trending now</span>
        </header>
        <TrackList label="Trending recordings">
          {chart.items.map((track, index) => {
            const rank = (chart.page - 1) * chart.limit + index + 1;
            return <li key={track.id}>
              <TrackCard
                track={track}
                position={rank}
                positionLabel={`Rank ${rank}`}
                highlight={rank <= 3}
                meta={<><strong>{track.plays.toLocaleString("en")}</strong><small>{track.plays === 1 ? "qualifying listen" : "qualifying listens"}</small></>}
              />
            </li>;
          })}
        </TrackList>
        <Pagination href="/trending" page={chart.page} pages={chart.pages} label="Trending chart" total={chart.total} noun={["ranked recording", "ranked recordings"]} anchor="trending-list-title" />
      </section> : chart.total > 0 ? <section className="catalog-empty trending-empty">
        <span className="empty-label">END OF THE CHART</span>
        <h2>This page is past the last rank.</h2>
        <p>The chart currently ranks {chart.total.toLocaleString("en")} {chart.total === 1 ? "recording" : "recordings"}.</p>
        <Link className="text-link dark-link" href="/trending">Back to the top <UiArrowRight size={16} aria-hidden="true" /></Link>
      </section> : <section className="catalog-empty trending-empty">
        <span className="empty-label">THE CHART IS JUST BEGINNING</span>
        <h2>No recent trends<br />to share yet.</h2>
        <p>The chart will grow as listeners spend time with published recordings. Only aggregated qualifying listens are counted.</p>
        <Link className="text-link dark-link" href="/explore">Explore published recordings <UiArrowRight size={16} aria-hidden="true" /></Link>
      </section>}
    </main>
  );
}

function ArrowRightIcon() { return <UiArrowRight size={18} aria-hidden="true" />; }

function Loading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function TrendingPage(props: Props) {
  return <Suspense fallback={<Loading />}><TrendingContent {...props} /></Suspense>;
}
