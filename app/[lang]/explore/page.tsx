import { PageLoading } from "@/app/ui/page-loading";
import { instrumentationHeading, instrumentationLabel } from "@/lib/i18n/labels";
import { getDictionary } from "@/lib/i18n/server";
import { fill } from "@/lib/i18n/fill";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { ArrowRight, AudioLines, Mic2, Radio, Search } from "lucide-react";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { countPublishedTracksByInstrumentation, countPublishedTracksByLanguage, searchPublishedTracks } from "@/lib/catalog/service";
import { instrumentationDetails, instrumentationFromParam, instrumentationValues, type Instrumentation } from "@/lib/catalog/sound";
import { catalogLanguages } from "@/lib/validation/catalog";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import { Pagination } from "@/app/ui/pagination";
import { parsePageParam } from "@/lib/ui/page-window";

export const metadata = {
  title: "Explore nasheeds",
  description: "Browse reviewed nasheeds across languages, meet their artists, and find your next meaningful listen.",
  alternates: { canonical: "/explore" },
};

type Props = { searchParams: Promise<{ page?: string | string[]; language?: string | string[]; sound?: string | string[] }> };
const perPage = 24;
type CatalogLanguage = (typeof catalogLanguages)[number];
const isCatalogLanguage = (value?: string): value is CatalogLanguage => catalogLanguages.some((language) => language === value);

async function ExploreContent({ searchParams }: Props) {
  await io();
  const t = await getDictionary();
  const x = t.explore;
  const params = await searchParams;
  const page = parsePageParam(params.page);
  const rawLanguage = Array.isArray(params.language) ? params.language[0] : params.language;
  const language = isCatalogLanguage(rawLanguage) ? rawLanguage : undefined;
  const instrumentation = instrumentationFromParam(Array.isArray(params.sound) ? params.sound[0] : params.sound);
  const sound = instrumentation ? instrumentationDetails[instrumentation].param : undefined;
  let soundCounts: Partial<Record<Instrumentation, number>> = {};
  let pageData: Awaited<ReturnType<typeof searchPublishedTracks>> = { items: [], page, limit: perPage, total: 0, pages: 0 };
  let languageCounts: Awaited<ReturnType<typeof countPublishedTracksByLanguage>> = [];
  let unavailable = false;
  let unconfigured = false;
  try {
    [pageData, languageCounts, soundCounts] = await Promise.all([
      searchPublishedTracks({ sort: "recent", page, limit: perPage, language, instrumentation }),
      countPublishedTracksByLanguage().catch(() => []),
      countPublishedTracksByInstrumentation().catch(() => ({})),
    ]);
  } catch (error) {
    unavailable = !(error instanceof DatabaseConfigurationError);
    unconfigured = error instanceof DatabaseConfigurationError;
  }

  const soundOptions = instrumentationValues.filter((value) => (soundCounts[value] ?? 0) > 0 || value === instrumentation);
  const heading = instrumentation
    ? `${language ? `${language} · ` : ""}${instrumentationHeading(t, instrumentation)}`
    : language ? fill(x.languageRecordings, { language }) : x.goodPlace;

  return <main className="explore-page page-width">
    <section className="explore-intro" aria-labelledby="explore-title">
      <div><p className="eyebrow"><span className="eyebrow-dot" /> {x.eyebrow}</p><h1 id="explore-title">{x.titleLine1}<br /><em>{x.titleLine2}</em></h1>
        <p>{x.lede}</p>
        <Link className="explore-search-link" href="/search"><Search size={17} aria-hidden="true" /><span>{x.searchPrompt}</span><ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
      <aside className="explore-side-note"><span className="explore-note-icon"><AudioLines size={21} aria-hidden="true" /></span><strong>{x.noteTitle}</strong><span>{x.noteBody}</span><Link href="/about">{x.noteLink} <ArrowRight size={14} aria-hidden="true" /></Link></aside>
    </section>
    <nav className="explore-filter-pills" aria-label={x.collections}>
      <Link className="is-active" href="/explore" aria-current="page">{x.allMusic}</Link><Link href="/trending">{t.nav.trending}</Link><Link href="/new-releases">{t.nav.newReleases}</Link><Link href="/stations"><Radio size={13} aria-hidden="true" /> {t.nav.stations}</Link><Link href="/playlists">{t.nav.playlists}</Link><Link href="/creators">{t.nav.creators}</Link>
    </nav>
    <section className="explore-results" aria-labelledby="explore-results-title">
      <header className="explore-results-heading"><div><p className="section-kicker"><span>{x.kicker}</span><span className="kicker-line" /> {x.kickerNote}</p><h2 id="explore-results-title">{heading}</h2></div><span className="explore-result-total">{pageData.total ? (pageData.total === 1 ? t.common.oneRecording : fill(t.common.recordings, { count: pageData.total.toLocaleString("en") })) : x.growing}</span></header>
      {languageCounts.length > 1 ? <nav className="explore-language-filter" aria-label={x.filterLanguage}>
        <Link className="ui-chip" href={exploreHref({ sound })} aria-current={!language ? "page" : undefined}>{x.allLanguages}</Link>
        {languageCounts.map((entry) => <Link key={entry.language} className="ui-chip" href={exploreHref({ language: entry.language, sound })} aria-current={language === entry.language ? "page" : undefined}>{entry.language}<span className="explore-language-count">{entry.count.toLocaleString("en")}</span></Link>)}
      </nav> : null}
      {soundOptions.length ? <nav className="explore-language-filter explore-sound-filter" aria-label={x.filterSound}>
        <span className="explore-filter-label"><Mic2 size={14} aria-hidden="true" /> {x.sound}</span>
        <Link className="ui-chip" href={exploreHref({ language })} aria-current={!instrumentation ? "page" : undefined}>{x.anySound}</Link>
        {soundOptions.map((value) => <Link key={value} className="ui-chip" data-sound={value} href={exploreHref({ language, sound: instrumentationDetails[value].param })} aria-current={instrumentation === value ? "page" : undefined}>{instrumentationLabel(t, value)}<span className="explore-language-count">{(soundCounts[value] ?? 0).toLocaleString("en")}</span></Link>)}
      </nav> : null}
      {pageData.items.length ? <>
        <TrackList label={language || instrumentation ? heading : x.published} layout="grid">
          {pageData.items.map((track, index) => <li key={track.id}><TrackCard track={track} position={(pageData.page - 1) * pageData.limit + index + 1} /></li>)}
        </TrackList>
        <Pagination href="/explore" page={pageData.page} pages={pageData.pages} label="Explore" params={{ language, sound }} total={pageData.total} noun={["recording", "recordings"]} anchor="explore-results-title" />
      </> : pageData.total > 0 ? <section className="catalog-empty explore-empty" aria-labelledby="explore-empty-title">
        <span className="explore-empty-icon"><AudioLines size={25} aria-hidden="true" /></span>
        <span className="empty-label">END OF THE LIST</span>
        <h2 id="explore-empty-title">This page is past the last recording.</h2>
        <p>The collection has {pageData.pages.toLocaleString("en")} {pageData.pages === 1 ? "page" : "pages"} right now.</p>
        <Link className="button button-outline" href={exploreHref({ language, sound }).replace("#explore-results-title", "")}>Back to the first page <ArrowRight size={15} /></Link>
      </section> : <section className="catalog-empty explore-empty" aria-labelledby="explore-empty-title">
        <span className="explore-empty-icon"><AudioLines size={25} aria-hidden="true" /></span>
        <span className="empty-label">{unavailable ? "A MOMENT, PLEASE" : unconfigured ? "CATALOG IN SETUP" : "A NOTE FROM THE LIBRARY"}</span>
        <h2 id="explore-empty-title">{unavailable ? "The collection is taking a short pause." : unconfigured ? "The library is being connected." : "The first recordings are on their way."}</h2>
        <p>{unavailable ? "Please try again in a little while." : unconfigured ? "Published recordings will appear as soon as the catalog is connected." : "Reviewed nasheeds will appear here as the collection opens."}</p>
        <Link className="button button-outline" href="/about">Learn about the library <ArrowRight size={15} /></Link>
      </section>}
    </section>
  </main>;
}

function exploreHref({ language, sound }: { language?: string; sound?: string }) {
  const params = new URLSearchParams();
  if (language) params.set("language", language);
  if (sound) params.set("sound", sound);
  const query = params.toString();
  return `/explore${query ? `?${query}` : ""}#explore-results-title`;
}

function ExploreLoading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function ExplorePage(props: Props) {
  return <Suspense fallback={<ExploreLoading />}><ExploreContent {...props} /></Suspense>;
}
