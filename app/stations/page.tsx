import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { io } from "next/cache";
import { ArrowRight, Moon, Radio, Sparkles } from "lucide-react";
import { PageLoading } from "@/app/ui/page-loading";
import { countPublishedTracksByMood } from "@/lib/catalog/service";
import { moodDetails, moodValues, stationMoods, type Mood } from "@/lib/catalog/sound";
import { StationPlayButton } from "@/app/stations/station-play-button";
import { StationArt } from "@/app/stations/station-art";

export const metadata = {
  title: "Mood stations",
  description: "Calm, Sleep, Focus and Kids stations — press play and let reviewed nasheeds keep flowing, plus Ramadan and Eid collections.",
  alternates: { canonical: "/stations" },
};

async function StationsContent() {
  await io();
  const counts = await countPublishedTracksByMood().catch(() => Object.fromEntries(moodValues.map((mood) => [mood, 0])) as Record<Mood, number>);
  const occasions = moodValues.filter((mood) => moodDetails[mood].kind === "occasion");
  return (
    <>
      <section className="station-grid" aria-label="Mood stations">
        {stationMoods.map((mood) => <StationCard key={mood} mood={mood} count={counts[mood]} />)}
      </section>
      <section className="track-section station-occasions" aria-labelledby="station-occasions-title">
        <header className="track-section-header">
          <div><h2 id="station-occasions-title">Seasons &amp; celebrations</h2><p>Collections for Ramadan and Eid, gathered from recordings reviewers have tagged.</p></div>
          <Link className="ui-btn ui-btn-secondary ui-btn-sm" href="/ramadan"><Moon size={15} aria-hidden="true" /> Ramadan mode</Link>
        </header>
        <div className="station-grid station-grid-occasions">
          {occasions.map((mood) => <StationCard key={mood} mood={mood} count={counts[mood]} />)}
        </div>
      </section>
    </>
  );
}

function StationCard({ mood, count }: { mood: Mood; count: number }) {
  const details = moodDetails[mood];
  return (
    <article className="station-card" data-mood={details.slug} style={{ "--mood-a": details.colors[0], "--mood-b": details.colors[1] } as CSSProperties}>
      <Link className="station-card-link" href={`/stations/${details.slug}`} aria-label={`${details.title} station — ${count} ${count === 1 ? "recording" : "recordings"}`}>
        <StationArt mood={mood} />
        <span className="station-card-copy">
          <span className="station-card-kicker">{details.kind === "mood" ? <><Radio size={12} aria-hidden="true" /> Station</> : <><Sparkles size={12} aria-hidden="true" /> Collection</>}</span>
          <strong>{details.title}</strong>
          <small>{details.description}</small>
          <span className="station-card-count">{count ? `${count.toLocaleString("en")} ${count === 1 ? "recording" : "recordings"}` : "Coming soon"} <ArrowRight size={14} aria-hidden="true" /></span>
        </span>
      </Link>
      {count ? <div className="station-card-play"><StationPlayButton mood={mood} title={details.title} size="sm" label="Play" /></div> : null}
    </article>
  );
}

export default function StationsPage() {
  return (
    <main className="subpage page-width stations-page">
      <div className="section-kicker"><span>DISCOVER</span><span className="kicker-line" /> MOOD STATIONS</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Press play on a feeling</p>
        <h1>Stations for<br /><em>every moment.</em></h1>
        <p className="subpage-lede">Pick a mood and the music keeps flowing — shuffled from reviewed recordings, with autoplay carrying on to similar nasheeds when a station runs out.</p>
      </div>
      <Suspense fallback={<PageLoading variant="catalog" label="Tuning the stations" />}>
        <StationsContent />
      </Suspense>
    </main>
  );
}
