import type { Metadata } from "next";
import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { listTrendingTracksPage } from "@/lib/catalog/service";
import { Pagination } from "@/app/ui/pagination";
import { parsePageParam } from "@/lib/ui/page-window";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { Flame } from "lucide-react";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/trending",
    locale: isLocale(lang) ? lang : undefined,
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
      </section> : chart.items.length ? <section className="track-section" aria-labelledby="trending-list-title">
        <header className="track-section-header">
          <div><h2 id="trending-list-title">Top recordings</h2><p>Last 30 days · published catalog only{chart.pages > 1 ? ` · ranks ${(chart.page - 1) * chart.limit + 1}–${(chart.page - 1) * chart.limit + chart.items.length}` : ""}</p></div>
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
      </section> : chart.total > 0 ? <section className="catalog-empty">
        <span className="empty-label">END OF THE CHART</span>
        <h2>This page is past the last rank.</h2>
        <p>The chart currently ranks {chart.total.toLocaleString("en")} {chart.total === 1 ? "recording" : "recordings"}.</p>
        <Link className="text-link dark-link" href="/trending">Back to the top <span aria-hidden="true">→</span></Link>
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

export default function TrendingPage(props: Props) {
  return <Suspense fallback={<Loading />}><TrendingContent {...props} /></Suspense>;
}
