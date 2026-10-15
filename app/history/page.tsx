import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight, Compass, History, Search, X } from "lucide-react";
import { auth } from "@/auth";
import { listListeningHistory } from "@/lib/library/service";
import { HistoryList, type HistoryEntry } from "@/app/history/history-list";
import { historyPageSchema } from "@/lib/validation/library";
import { requestTimestamp } from "@/lib/request-time";

export const metadata = { title: "Listening history", robots: { index: false, follow: false } };

type HistoryItem = {
  _id: unknown;
  playedAt: string | Date;
  secondsPlayed: number;
  completed: boolean;
  track: HistoryEntry["track"];
};

async function HistoryContent({ searchParams }: { searchParams: Promise<{ page?: string | string[]; q?: string | string[] }> }) {
  const params = await searchParams;
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const parsed = historyPageSchema.safeParse({ page: rawPage, q: rawQuery });
  const page = parsed.success ? parsed.data.page : 1;
  const query = parsed.success ? parsed.data.q : undefined;
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fhistory");
  const history = await listListeningHistory(session.user.id, page, 24, query);
  const entries: HistoryEntry[] = (history.items as HistoryItem[]).map((item) => ({
    id: String(item._id),
    playedAt: new Date(item.playedAt).toISOString(),
    secondsPlayed: item.secondsPlayed,
    completed: item.completed,
    track: item.track,
  }));
  const pageHref = (target: number) => `/history?page=${target}${query ? `&q=${encodeURIComponent(query)}` : ""}`;

  return (
    <main className="subpage library-page page-width history-page">
      <div className="section-kicker"><span>YOUR LISTENING</span><span className="kicker-line" /> PRIVATE TO YOU</div>
      <div className="library-welcome">
        <p className="eyebrow"><span className="eyebrow-dot" /> Recently played</p>
        <h1>Where the words<br /><em>have taken you.</em></h1>
        <p className="subpage-lede">Tracks you have started listening to appear here. Only you can see this history.</p>
      </div>
      <section className="track-section" aria-labelledby="history-heading">
        <header className="track-section-header">
          <div><h2 id="history-heading">Listening history</h2><p>{query ? <>Plays matching “{query}”</> : "Your most recent plays first"}</p></div>
          <span className="ui-badge" data-tone="primary"><History size={13} aria-hidden="true" /> {history.total.toLocaleString("en")} {history.total === 1 ? "play" : "plays"}</span>
        </header>
        <form className="history-search-bar" action="/history" method="get" role="search">
          <label className="visually-hidden" htmlFor="history-search-query">Search by track or artist</label>
          <span className="ui-input-icon">
            <Search size={17} aria-hidden="true" />
            <input id="history-search-query" className="ui-input" name="q" type="search" maxLength={120} defaultValue={query ?? ""} placeholder="Search by title, transliteration, or artist" />
          </span>
          <button className="ui-btn" type="submit">Search</button>
          {query ? <Link className="ui-btn ui-btn-ghost" href="/history"><X size={15} aria-hidden="true" /> Clear</Link> : null}
        </form>
        {entries.length
          ? <HistoryList entries={entries} serverNow={requestTimestamp()} />
          : <div className="ui-empty">
            <span className="ui-empty-icon"><History size={24} aria-hidden="true" /></span>
            <h3>{query ? "No listening history matches this search." : "Nothing played yet."}</h3>
            <p>{query ? "Try another title or artist name." : "Your listening history will appear here after you start a track from the public catalog."}</p>
            {!query ? <Link className="ui-btn" href="/explore"><Compass size={16} aria-hidden="true" /> Explore the collection</Link> : null}
          </div>}
        {history.pages > 1 && <nav className="ui-pagination" aria-label="Listening history pages">
          <span>Page {page} of {history.pages}</span>
          <div className="ui-pagination-controls">
            {page > 1 ? <Link className="ui-btn ui-btn-secondary ui-btn-sm" href={pageHref(page - 1)}><ArrowLeft size={15} aria-hidden="true" /> Newer</Link> : null}
            {page < history.pages ? <Link className="ui-btn ui-btn-secondary ui-btn-sm" href={pageHref(page + 1)}>Older <ArrowRight size={15} aria-hidden="true" /></Link> : null}
          </div>
        </nav>}
      </section>
    </main>
  );
}

function HistoryLoading() {
  return <PageLoading variant="workspace" label="Preparing your workspace" />;
}

export const instant = false;

export default function HistoryPage({ searchParams }: { searchParams: Promise<{ page?: string | string[]; q?: string | string[] }> }) {
  return <Suspense fallback={<HistoryLoading />}><HistoryContent searchParams={searchParams} /></Suspense>;
}
