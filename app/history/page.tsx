import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { listListeningHistory } from "@/lib/library/service";
import { PlayHistoryTrack } from "@/app/history/play-history-track";
import { historyPageSchema } from "@/lib/validation/library";

export const metadata = { title: "Listening history", robots: { index: false, follow: false } };

async function HistoryContent({ searchParams }: { searchParams: Promise<{ page?: string | string[]; q?: string | string[] }> }) {
  const params = await searchParams;
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const rawQuery = Array.isArray(params.q) ? params.q[0] : params.q;
  const parsed = historyPageSchema.safeParse({ page: rawPage, q: rawQuery });
  const page = parsed.success ? parsed.data.page : 1;
  const query = parsed.success ? parsed.data.q : undefined;
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const history = await listListeningHistory(session.user.id, page, 24, query);

  return (
    <main className="subpage library-page page-width">
      <div className="section-kicker"><span>YOUR LISTENING</span><span className="kicker-line" /> PRIVATE TO YOU</div>
      <div className="library-welcome">
        <p className="eyebrow"><span className="eyebrow-dot" /> Recently played</p>
        <h1>Where the words<br /><em>have taken you.</em></h1>
        <p className="subpage-lede">Tracks you have started listening to appear here. Only you can see this history.</p>
        <div className="library-actions"><Link className="button button-dark" href="/explore">Explore the collection <span aria-hidden="true">→</span></Link></div>
      </div>
      <section className="library-section" aria-labelledby="history-heading">
        <div className="library-section-heading"><div><p className="eyebrow">RECENT PLAYS</p><h2 id="history-heading">Listening history</h2></div><span>{history.total} {history.total === 1 ? "play" : "plays"}</span></div>
        <form className="history-search" action="/history" method="get">
          <label htmlFor="history-search-query">Search by track or artist</label>
          <div><input id="history-search-query" name="q" type="search" maxLength={120} defaultValue={query ?? ""} placeholder="Title, transliteration, or artist" /><button className="button button-dark" type="submit">Search</button></div>
          {query && <Link className="text-link dark-link" href="/history">Clear search</Link>}
        </form>
        {history.items.length ? (
          <ol className="library-track-list history-track-list">
            {history.items.map((item: {
              _id: string;
              playedAt: string | Date;
              secondsPlayed: number;
              completed: boolean;
              track: { id: string; title: string; slug: string; language: string; durationSeconds: number; offlineAllowed?: boolean; primaryArtist: { name: string; slug: string } };
            }) => (
              <li key={item._id}>
                <span className="track-number" aria-hidden="true">♪</span>
                <div className="history-track-copy"><strong>{item.track.title}</strong><span>{item.track.primaryArtist.name} · {item.track.language}</span></div>
                <time className="track-meta" dateTime={new Date(item.playedAt).toISOString()}>{new Date(item.playedAt).toLocaleDateString()}</time>
                <span className="track-meta">{item.completed ? "Completed" : `${Math.floor(item.secondsPlayed / 60)}:${String(item.secondsPlayed % 60).padStart(2, "0")} played`}</span>
                <PlayHistoryTrack track={{
                  id: item.track.id,
                  slug: item.track.slug,
                  title: item.track.title,
                  primaryArtist: item.track.primaryArtist,
                  language: item.track.language,
                  durationSeconds: item.track.durationSeconds,
                  offlineAllowed: item.track.offlineAllowed,
                }} />
              </li>
            ))}
          </ol>
        ) : <p className="library-empty">{query ? "No listening history matches this search." : "Your listening history will appear here after you start a track from the public catalog."}</p>}
        {history.pages > 1 && <nav className="history-pagination" aria-label="Listening history pages">
          {page > 1 ? <Link className="button button-outline" href={`/history?page=${page - 1}${query ? `&q=${encodeURIComponent(query)}` : ""}`}>← Newer</Link> : <span />}
          <span>Page {page} of {history.pages}</span>
          {page < history.pages ? <Link className="button button-outline" href={`/history?page=${page + 1}${query ? `&q=${encodeURIComponent(query)}` : ""}`}>Older →</Link> : <span />}
        </nav>}
      </section>
    </main>
  );
}

function HistoryLoading() {
  return <main className="subpage library-page page-width" aria-busy="true"><div className="section-kicker"><span>YOUR LISTENING</span><span className="kicker-line" /> PRIVATE TO YOU</div><div className="library-welcome"><p className="eyebrow"><span className="eyebrow-dot" /> Checking your session</p><h1>Your recent plays.</h1><p className="subpage-lede">Loading your private history…</p></div></main>;
}

export const instant = false;

export default function HistoryPage({ searchParams }: { searchParams: Promise<{ page?: string | string[]; q?: string | string[] }> }) {
  return <Suspense fallback={<HistoryLoading />}><HistoryContent searchParams={searchParams} /></Suspense>;
}
