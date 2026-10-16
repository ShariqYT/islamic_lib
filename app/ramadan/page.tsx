import Link from "next/link";
import { Suspense, type CSSProperties } from "react";
import { io } from "next/cache";
import { ArrowRight, BellRing, BookOpen, Compass, PartyPopper } from "lucide-react";
import { RamadanDashboard } from "@/app/ramadan/ramadan-dashboard";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import { StationPlayButton } from "@/app/stations/station-play-button";
import { searchPublishedTracks } from "@/lib/catalog/service";
import { moodDetails, type Mood } from "@/lib/catalog/sound";

export const metadata = {
  title: "Ramadan & Eid",
  description: "Today's Hijri date, live suhoor and iftar countdowns, the year's Islamic dates, and nasheeds for Ramadan and Eid.",
  alternates: { canonical: "/ramadan" },
};

async function SeasonalShelf({ mood }: { mood: Mood }) {
  await io();
  const details = moodDetails[mood];
  const result = await searchPublishedTracks({ mood, sort: "recent", page: 1, limit: 50 }).catch(() => null);
  const items = result?.items ?? [];
  return (
    <section className="track-section ramadan-shelf" aria-labelledby={`ramadan-shelf-${details.slug}`} style={{ "--mood-a": details.colors[0], "--mood-b": details.colors[1] } as CSSProperties}>
      <header className="track-section-header">
        <div>
          <h2 id={`ramadan-shelf-${details.slug}`}>{mood === "EID" ? "Eid playlist" : "Ramadan nasheeds"}</h2>
          <p>{details.description}</p>
        </div>
        <div className="ramadan-shelf-actions">
          {items.length ? <StationPlayButton mood={mood} title={mood === "EID" ? "Eid" : "Ramadan"} tracks={items} size="md" label="Play all" /> : null}
          <Link className="ui-btn ui-btn-secondary" href={`/stations/${details.slug}`}>See all <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
      </header>
      {items.length ? (
        <TrackList label={mood === "EID" ? "Eid playlist" : "Ramadan nasheeds"} layout="grid">
          {items.slice(0, 8).map((track, index) => <li key={track.id}><TrackCard track={track} position={index + 1} /></li>)}
        </TrackList>
      ) : (
        <div className="ui-empty ramadan-shelf-empty">
          <span className="ui-empty-icon">{mood === "EID" ? <PartyPopper size={22} aria-hidden="true" /> : <BookOpen size={22} aria-hidden="true" />}</span>
          <h3>{mood === "EID" ? "The Eid playlist is being gathered." : "Ramadan nasheeds are on their way."}</h3>
          <p>Recordings appear here as our reviewers tag them for the season.</p>
        </div>
      )}
    </section>
  );
}

export default function RamadanPage() {
  return (
    <main className="subpage page-width ramadan-page">
      <div className="section-kicker"><span>RAMADAN MODE</span><span className="kicker-line" /> HIJRI CALENDAR</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> A month of mercy</p>
        <h1>Ramadan<br /><em>&amp; Eid.</em></h1>
        <p className="subpage-lede">Today&apos;s Hijri date, suhoor and iftar with a live countdown, the year&apos;s key dates, and nasheeds for the season — all worked out on your device.</p>
        <nav className="reminders-jump" aria-label="Related">
          <Link className="ui-chip" href="/reminders#prayer-times"><BellRing size={14} aria-hidden="true" /> Prayer times &amp; reminders</Link>
          <Link className="ui-chip" href="/reminders#qibla"><Compass size={14} aria-hidden="true" /> Qibla</Link>
          <Link className="ui-chip" href="/quran"><BookOpen size={14} aria-hidden="true" /> Khatam planner</Link>
        </nav>
      </div>
      <RamadanDashboard />
      <Suspense fallback={<div className="ramadan-shelf-skeleton" aria-hidden="true" />}><SeasonalShelf mood="RAMADAN" /></Suspense>
      <Suspense fallback={<div className="ramadan-shelf-skeleton" aria-hidden="true" />}><SeasonalShelf mood="EID" /></Suspense>
    </main>
  );
}
