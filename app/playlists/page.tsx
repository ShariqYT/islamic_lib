import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { io } from "next/cache";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { listPublicPlaylists } from "@/lib/library/service";
import { publicPlaylistSearchSchema } from "@/lib/validation/library";

export const metadata = {
  title: "Public playlists",
  description: "Browse public community playlists of reviewed nasheeds.",
  alternates: { canonical: "/playlists" },
};

type Props = { searchParams: Promise<{ page?: string | string[]; q?: string | string[] }> };

async function PublicPlaylistDirectory({ searchParams }: Props) {
  await io();
  const params = await searchParams;
  const rawPage = params.page;
  const rawQuery = params.q;
  const parsed = publicPlaylistSearchSchema.safeParse({
    page: Array.isArray(rawPage) ? "" : rawPage ?? "1",
    q: Array.isArray(rawQuery) ? "" : rawQuery,
    limit: 24,
  });
  const page = parsed.success ? parsed.data.page : 1;
  const query = parsed.success ? parsed.data.q : undefined;
  let result: Awaited<ReturnType<typeof listPublicPlaylists>> | null = null;
  let unavailable = false;
  let unconfigured = false;
  try {
    result = await listPublicPlaylists(page, 24, query);
  } catch (error) {
    unconfigured = error instanceof DatabaseConfigurationError;
    unavailable = !unconfigured;
  }
  if (result && page > Math.max(result.pages, 1)) redirect(playlistPageHref(Math.max(result.pages, 1), query));

  return (
    <main className="subpage page-width discovery-page">
      <div className="section-kicker"><span>DISCOVER</span><span className="kicker-line" /> COMMUNITY PLAYLISTS</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Shared listening, gathered by listeners</p>
        <h1>Playlists to<br /><em>listen through.</em></h1>
        <p className="subpage-lede">Browse public playlists made from recordings currently available in the library.</p>
      </div>
      <form action="/playlists" method="get" className="playlist-search-form">
        <label htmlFor="public-playlist-query">Search public playlists</label>
        <div><input id="public-playlist-query" type="search" name="q" maxLength={120} defaultValue={query ?? ""} placeholder="Playlist title or description" /><button className="button button-dark" type="submit">Search</button></div>
      </form>
      {unavailable || unconfigured ? <section className="catalog-empty">
        <span className="empty-label">{unconfigured ? "CATALOG IN SETUP" : "A MOMENT, PLEASE"}</span>
        <h2>{unconfigured ? "The playlist directory is being connected." : "The playlist directory is temporarily unavailable."}</h2>
        <p>{unconfigured ? "Public playlists will appear here when the catalog is configured." : "Please try again in a little while."}</p>
      </section> : result?.items.length ? <>
        <div className="search-result-heading"><h2>{result.total} {result.total === 1 ? "playlist" : "playlists"}</h2><span>{query ? `Matches for “${query}”` : "Public community lists"}</span></div>
        <div className="catalog-release-grid">
          {result.items.map((playlist) => <Link className="catalog-release-card" key={playlist.id} href={`/playlists/${playlist.id}`}>
            <span className="catalog-release-art" aria-hidden="true">♫</span>
            <span className="catalog-release-copy public-playlist-card-copy"><strong>{playlist.title}</strong>
              {playlist.description && <span className="public-playlist-description">{playlist.description}</span>}
              <span>{playlist.trackCount} {playlist.trackCount === 1 ? "recording" : "recordings"}</span>
            </span>
            <span aria-hidden="true">↗</span>
          </Link>)}
        </div>
        {result.pages > 1 && <nav className="history-pagination" aria-label="Public playlist pages">
          {result.page > 1 ? <Link className="button button-outline" href={playlistPageHref(result.page - 1, query)}>← Newer</Link> : <span />}
          <span>Page {result.page} of {result.pages}</span>
          {result.page < result.pages ? <Link className="button button-outline" href={playlistPageHref(result.page + 1, query)}>Older →</Link> : <span />}
        </nav>}
      </> : <section className="catalog-empty">
        <span className="empty-label">A NOTE FROM THE LIBRARY</span>
        <h2>{query ? "No public playlists match." : <>No public playlists<br />just yet.</>}</h2>
        <p>{query ? "Try another title or description." : "When listeners share a playlist publicly, it will find a home here."}</p>
        <Link className="text-link dark-link" href="/explore">Explore published recordings <span aria-hidden="true">→</span></Link>
      </section>}
    </main>
  );
}

function playlistPageHref(page: number, query?: string) {
  const params = new URLSearchParams({ page: String(page) });
  if (query) params.set("q", query);
  return `/playlists?${params.toString()}`;
}

function Loading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function PublicPlaylistsPage(props: Props) {
  return <Suspense fallback={<Loading />}><PublicPlaylistDirectory {...props} /></Suspense>;
}
