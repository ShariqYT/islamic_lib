import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/server";
import { fill } from "@/lib/i18n/fill";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { Suspense, type CSSProperties } from "react";
import { io } from "next/cache";
import { ArrowRight, Moon, Radio, Sparkles } from "lucide-react";
import { PageLoading } from "@/app/ui/page-loading";
import { countPublishedTracksByMood } from "@/lib/catalog/service";
import { moodDetails, moodValues, stationMoods, type Mood } from "@/lib/catalog/sound";
import { StationPlayButton } from "@/app/[lang]/stations/station-play-button";
import { StationArt } from "@/app/[lang]/stations/station-art";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/stations",
    locale: isLocale(lang) ? lang : undefined,
    title: "Mood stations",
    description: "Calm, Sleep, Focus and Kids stations — press play and let reviewed nasheeds keep flowing, plus Ramadan and Eid collections.",
  });
}

async function StationsContent() {
  await io();
  const t = await getDictionary();
  const counts = await countPublishedTracksByMood().catch(() => Object.fromEntries(moodValues.map((mood) => [mood, 0])) as Record<Mood, number>);
  const occasions = moodValues.filter((mood) => moodDetails[mood].kind === "occasion");
  return (
    <>
      <section className="station-grid" aria-label="Mood stations">
        {stationMoods.map((mood) => <StationCard key={mood} mood={mood} count={counts[mood]} t={t} />)}
      </section>
      <section className="track-section station-occasions" aria-labelledby="station-occasions-title">
        <header className="track-section-header">
          <div><h2 id="station-occasions-title">{t.stations.seasons}</h2><p>{t.stations.seasonsBody}</p></div>
          <Link className="ui-btn ui-btn-secondary ui-btn-sm" href="/ramadan"><Moon size={15} aria-hidden="true" /> {t.stations.ramadanMode}</Link>
        </header>
        <div className="station-grid station-grid-occasions">
          {occasions.map((mood) => <StationCard key={mood} mood={mood} count={counts[mood]} t={t} />)}
        </div>
      </section>
    </>
  );
}

function StationCard({ mood, count, t }: { mood: Mood; count: number; t: Dictionary }) {
  const details = moodDetails[mood];
  const copy = t.stations.moods[mood];
  const total = count === 1 ? t.common.oneRecording : fill(t.common.recordings, { count: count.toLocaleString("en") });
  return (
    <article className="station-card" data-mood={details.slug} style={{ "--mood-a": details.colors[0], "--mood-b": details.colors[1] } as CSSProperties}>
      <Link className="station-card-link" href={`/stations/${details.slug}`} aria-label={`${copy.title} — ${total}`}>
        <StationArt mood={mood} />
        <span className="station-card-copy">
          <span className="station-card-kicker">{details.kind === "mood" ? <><Radio size={12} aria-hidden="true" /> {t.stations.station}</> : <><Sparkles size={12} aria-hidden="true" /> {t.stations.collection}</>}</span>
          <strong>{copy.title}</strong>
          <small>{copy.description}</small>
          <span className="station-card-count">{count ? total : t.common.comingSoon} <ArrowRight size={14} aria-hidden="true" /></span>
        </span>
      </Link>
      {count ? <div className="station-card-play"><StationPlayButton mood={mood} title={copy.title} size="sm" label={t.stations.play} /></div> : null}
    </article>
  );
}

export default async function StationsPage() {
  const t = await getDictionary();
  const x = t.stations;
  return (
    <main className="subpage page-width stations-page">
      <div className="section-kicker"><span>{x.kicker}</span><span className="kicker-line" /> {x.kickerNote}</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> {x.eyebrow}</p>
        <h1>{x.titleLine1}<br /><em>{x.titleLine2}</em></h1>
        <p className="subpage-lede">{x.lede}</p>
      </div>
      <Suspense fallback={<PageLoading variant="catalog" label={x.tuning} />}>
        <StationsContent />
      </Suspense>
    </main>
  );
}
