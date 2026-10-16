import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type CSSProperties } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import { ArrowLeft, Infinity as InfinityIcon, Moon, Radio } from "lucide-react";
import { PageLoading } from "@/app/ui/page-loading";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import { Pagination } from "@/app/ui/pagination";
import { parsePageParam } from "@/lib/ui/page-window";
import { searchPublishedTracks } from "@/lib/catalog/service";
import { moodDetails, moodFromSlug, moodValues, type Mood } from "@/lib/catalog/sound";
import { StationPlayButton } from "@/app/stations/station-play-button";
import { StationArt } from "@/app/stations/station-art";

type Props = { params: Promise<{ mood: string }>; searchParams: Promise<{ page?: string | string[] }> };
const perPage = 24;

export function generateStaticParams() {
  return moodValues.map((mood) => ({ mood: moodDetails[mood].slug }));
}

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const mood = moodFromSlug((await params).mood);
  if (!mood) return { title: "Station not found" };
  const details = moodDetails[mood];
  return {
    title: details.kind === "mood" ? `${details.title} station` : `${details.title} nasheeds`,
    description: details.description,
    alternates: { canonical: `/stations/${details.slug}` },
  };
}

async function StationTracks({ mood, searchParams }: { mood: Mood; searchParams: Props["searchParams"] }) {
  await io();
  const page = parsePageParam((await searchParams).page);
  const details = moodDetails[mood];
  let result: Awaited<ReturnType<typeof searchPublishedTracks>> = { items: [], page, limit: perPage, total: 0, pages: 0 };
  let everything: Awaited<ReturnType<typeof searchPublishedTracks>>["items"] = [];
  let unavailable = false;
  try {
    [result, { items: everything }] = await Promise.all([
      searchPublishedTracks({ mood, sort: "recent", page, limit: perPage }),
      // The whole station (up to 50) feeds "Play station", like Play all on albums and playlists.
      searchPublishedTracks({ mood, sort: "recent", page: 1, limit: 50 }),
    ]);
  } catch {
    unavailable = true;
  }
  return (
    <>
      <div className="station-hero-actions">
        <StationPlayButton mood={mood} title={details.title} tracks={everything} />
        <span className="station-hero-note"><InfinityIcon size={15} aria-hidden="true" /> Shuffled, then autoplay continues with similar nasheeds</span>
      </div>
      <section className="track-section" aria-labelledby="station-tracks-title">
        <header className="track-section-header">
          <div><h2 id="station-tracks-title">In this {details.kind === "mood" ? "station" : "collection"}</h2><p>{result.total ? `${result.total.toLocaleString("en")} reviewed ${result.total === 1 ? "recording" : "recordings"}` : "Reviewed recordings tagged by our team"}</p></div>
        </header>
        {unavailable ? <div className="ui-empty"><h3>This station is taking a short pause.</h3><p>Please try again in a little while.</p></div>
          : result.items.length ? <>
            <TrackList label={`${details.title} recordings`}>
              {result.items.map((track, index) => <li key={track.id}><TrackCard track={track} position={(result.page - 1) * result.limit + index + 1} /></li>)}
            </TrackList>
            <Pagination href={`/stations/${details.slug}`} page={result.page} pages={result.pages} label={`${details.title} station`} total={result.total} noun={["recording", "recordings"]} anchor="station-tracks-title" />
          </>
          : <div className="ui-empty station-empty">
            <span className="ui-empty-icon"><Radio size={24} aria-hidden="true" /></span>
            <h3>{result.total ? "This page is past the last recording." : "This station is still quiet."}</h3>
            <p>{result.total ? "Go back to the first page to keep listening." : "Recordings appear here as reviewers tag them. Explore the full collection in the meantime."}</p>
            <Link className="ui-btn ui-btn-secondary" href={result.total ? `/stations/${details.slug}` : "/explore"}>{result.total ? "First page" : "Explore nasheeds"}</Link>
          </div>}
      </section>
    </>
  );
}

export default async function StationPage({ params, searchParams }: Props) {
  const mood = moodFromSlug((await params).mood);
  if (!mood) notFound();
  const details = moodDetails[mood];
  return (
    <main className="subpage page-width station-page" style={{ "--mood-a": details.colors[0], "--mood-b": details.colors[1] } as CSSProperties}>
      <nav className="station-breadcrumb" aria-label="Breadcrumb"><Link href="/stations"><ArrowLeft size={14} aria-hidden="true" /> All stations</Link>{details.kind === "occasion" ? <Link href="/ramadan"><Moon size={14} aria-hidden="true" /> Ramadan mode</Link> : null}</nav>
      <section className="station-hero" aria-labelledby="station-title">
        <StationArt mood={mood} size="lg" />
        <div className="station-hero-copy">
          <p className="station-hero-kicker">{details.kind === "mood" ? "Mood station" : "Seasonal collection"}</p>
          <h1 id="station-title">{details.title}</h1>
          <p className="station-hero-description">{details.description}</p>
        </div>
      </section>
      <Suspense fallback={<PageLoading variant="catalog" label={`Tuning ${details.title}`} />}>
        <StationTracks mood={mood} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
