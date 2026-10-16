import Link from "next/link";
import { getDictionary } from "@/lib/i18n/server";
import { fill } from "@/lib/i18n/fill";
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
import { StationPlayButton } from "@/app/[lang]/stations/station-play-button";
import { StationArt } from "@/app/[lang]/stations/station-art";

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
  const t = await getDictionary();
  const x = t.stations;
  const copy = x.moods[mood];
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
        <StationPlayButton mood={mood} title={copy.title} tracks={everything} />
        <span className="station-hero-note"><InfinityIcon size={15} aria-hidden="true" /> {x.shuffledNote}</span>
      </div>
      <section className="track-section" aria-labelledby="station-tracks-title">
        <header className="track-section-header">
          <div><h2 id="station-tracks-title">{details.kind === "mood" ? x.inStation : x.inCollection}</h2><p>{result.total ? fill(x.reviewed, { count: result.total.toLocaleString("en") }) : x.reviewedNote}</p></div>
        </header>
        {unavailable ? <div className="ui-empty"><h3>{x.unavailable}</h3><p>{t.search.unavailableBody}</p></div>
          : result.items.length ? <>
            <TrackList label={copy.title}>
              {result.items.map((track, index) => <li key={track.id}><TrackCard track={track} position={(result.page - 1) * result.limit + index + 1} /></li>)}
            </TrackList>
            <Pagination href={`/stations/${details.slug}`} page={result.page} pages={result.pages} label={fill(x.playTitle, { title: copy.title })} total={result.total} noun={["recording", "recordings"]} anchor="station-tracks-title" />
          </>
          : <div className="ui-empty station-empty">
            <span className="ui-empty-icon"><Radio size={24} aria-hidden="true" /></span>
            <h3>{result.total ? x.pastLast : x.quiet}</h3>
            <p>{result.total ? x.pastLastBody : x.quietBody}</p>
            <Link className="ui-btn ui-btn-secondary" href={result.total ? `/stations/${details.slug}` : "/explore"}>{result.total ? x.firstPage : x.explore}</Link>
          </div>}
      </section>
    </>
  );
}

export default async function StationPage({ params, searchParams }: Props) {
  const mood = moodFromSlug((await params).mood);
  if (!mood) notFound();
  const details = moodDetails[mood];
  const t = await getDictionary();
  const copy = t.stations.moods[mood];
  return (
    <main className="subpage page-width station-page" style={{ "--mood-a": details.colors[0], "--mood-b": details.colors[1] } as CSSProperties}>
      <nav className="station-breadcrumb" aria-label="Breadcrumb"><Link href="/stations"><ArrowLeft size={14} aria-hidden="true" /> {t.stations.allStations}</Link>{details.kind === "occasion" ? <Link href="/ramadan"><Moon size={14} aria-hidden="true" /> {t.stations.ramadanMode}</Link> : null}</nav>
      <section className="station-hero" aria-labelledby="station-title">
        <StationArt mood={mood} size="lg" />
        <div className="station-hero-copy">
          <p className="station-hero-kicker">{details.kind === "mood" ? t.stations.moodStation : t.stations.seasonal}</p>
          <h1 id="station-title">{copy.title}</h1>
          <p className="station-hero-description">{copy.description}</p>
        </div>
      </section>
      <Suspense fallback={<PageLoading variant="catalog" label={t.stations.tuning} />}>
        <StationTracks mood={mood} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
