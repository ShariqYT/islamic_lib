import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/server";
import { Suspense, type CSSProperties } from "react";
import { io } from "next/cache";
import { ArrowRight, BellRing, BookOpen, Compass, Moon, PartyPopper } from "lucide-react";
import { RamadanDashboard } from "@/app/(site)/ramadan/ramadan-dashboard";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import { StationPlayButton } from "@/app/(site)/stations/station-play-button";
import { searchPublishedTracks } from "@/lib/catalog/service";
import { moodDetails, type Mood } from "@/lib/catalog/sound";
import { WorshipShell } from "@/app/ui/worship-shell";
import { pageMetadata } from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/ramadan",
    title: "Ramadan & Eid",
    description: "Today's Hijri date, live suhoor and iftar countdowns, the year's Islamic dates, and nasheeds for Ramadan and Eid.",
  });
}

async function SeasonalShelf({ mood }: { mood: Mood }) {
  await io();
  const t = await getDictionary();
  const title = mood === "EID" ? t.ramadan.eidPlaylist : t.ramadan.ramadanNasheeds;
  const details = moodDetails[mood];
  const result = await searchPublishedTracks({ mood, sort: "recent", page: 1, limit: 50 }).catch(() => null);
  const items = result?.items ?? [];
  return (
    <section className="track-section ramadan-shelf" aria-labelledby={`ramadan-shelf-${details.slug}`} style={{ "--mood-a": details.colors[0], "--mood-b": details.colors[1] } as CSSProperties}>
      <header className="track-section-header">
        <div>
          <h2 id={`ramadan-shelf-${details.slug}`}>{title}</h2>
          <p>{t.stations.moods[mood].description}</p>
        </div>
        <div className="ramadan-shelf-actions">
          {items.length ? <StationPlayButton mood={mood} title={t.stations.moods[mood].title} tracks={items} size="md" label={t.stations.playAll} /> : null}
          <Link className="ui-btn ui-btn-secondary" href={`/stations/${details.slug}`}>{t.common.seeAll} <ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
      </header>
      {items.length ? (
        <TrackList label={title} layout="grid">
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

export default async function RamadanPage() {
  const t = await getDictionary();
  const r = t.ramadan;
  return (
    <WorshipShell><main className="subpage page-width ramadan-page worship-page">
      <div className="section-kicker"><span>{r.kicker}</span><span className="kicker-line" /> {r.kickerNote}</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> {r.eyebrow}</p>
        <h1>{r.titleLine1}<br /><em>{r.titleLine2}</em></h1>
        <p className="subpage-lede">{r.lede}</p>
        <nav className="reminders-jump" aria-label={r.related}>
          <Link className="ui-chip" href="/prayer-guide"><BookOpen size={14} aria-hidden="true" /> Prayer guide</Link>
          <Link className="ui-chip" href="/dua"><Moon size={14} aria-hidden="true" /> Dua collection</Link>
          <Link className="ui-chip" href="/reminders#prayer-times"><BellRing size={14} aria-hidden="true" /> {r.prayerLink}</Link>
          <Link className="ui-chip" href="/reminders#qibla"><Compass size={14} aria-hidden="true" /> {t.reminders.qibla}</Link>
          <Link className="ui-chip" href="/quran"><BookOpen size={14} aria-hidden="true" /> {r.khatamLink}</Link>
        </nav>
      </div>
      <RamadanDashboard />
      <Suspense fallback={<div className="ramadan-shelf-skeleton" aria-hidden="true" />}><SeasonalShelf mood="RAMADAN" /></Suspense>
      <Suspense fallback={<div className="ramadan-shelf-skeleton" aria-hidden="true" />}><SeasonalShelf mood="EID" /></Suspense>
    </main></WorshipShell>
  );
}
