import type { Metadata } from "next";
import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ListMusic, Search, X } from "lucide-react";
import { CollectionPagination } from "@/app/[lang]/library/collection-pagination";
import { CollectionCard, CollectionGrid, SectionHeader } from "@/app/ui/collection-card";
import { Suspense } from "react";
import { io } from "next/cache";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { listPublicPlaylists } from "@/lib/library/service";
import { publicPlaylistSearchSchema } from "@/lib/validation/library";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/playlists",
    locale: isLocale(lang) ? lang : undefined,
    title: "Public playlists",
    description: "Browse public community playlists of reviewed nasheeds.",
  });
}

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
    <main className="subpage page-width discovery-page collection-page">
      <div className="section-kicker"><span>DISCOVER</span><span className="kicker-line" /> COMMUNITY PLAYLISTS</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Shared listening, gathered by listeners</p>
        <h1>Playlists to<br /><em>listen through.</em></h1>
        <p className="subpage-lede">Browse public playlists made from recordings currently available in the library.</p>
      </div>
      <form action="/playlists" method="get" className="collection-toolbar" role="search">
        <div className="ui-field">
          <label className="ui-label" htmlFor="public-playlist-query">Search public playlists</label>
          <span className="ui-input-icon">
            <Search size={17} aria-hidden="true" />
            <input id="public-playlist-query" className="ui-input" type="search" name="q" maxLength={120} defaultValue={query ?? ""} placeholder="Playlist title or description" />
          </span>
        </div>
        <button className="ui-btn" type="submit"><Search size={15} aria-hidden="true" /> Search</button>
        {query ? <Link className="ui-btn ui-btn-ghost" href="/playlists"><X size={15} aria-hidden="true" /> Clear</Link> : null}
      </form>
      {unavailable || unconfigured ? (
        <div className="ui-empty library-empty-card">
          <span className="ui-empty-icon"><ListMusic size={24} aria-hidden="true" /></span>
          <h2>{unconfigured ? "The playlist directory is being connected." : "The playlist directory is temporarily unavailable."}</h2>
          <p>{unconfigured ? "Public playlists will appear here when the catalog is configured." : "Please try again in a little while."}</p>
        </div>
      ) : result?.items.length ? (
        <section className="track-section" aria-labelledby="public-playlists-heading">
          <SectionHeader id="public-playlists-heading" title={query ? `Results for “${query}”` : "Community playlists"} description={query ? "Public playlists whose title or description match." : "Most recently updated first."} aside={<span className="ui-badge library-section-count">{result.total} {result.total === 1 ? "playlist" : "playlists"}</span>} />
          <CollectionGrid label="Public playlists">
            {result.items.map((playlist) => (
              <li key={playlist.id}>
                <CollectionCard kind="playlist" href={`/playlists/${playlist.id}`} title={playlist.title} subtitle={playlist.description || undefined} meta={`${playlist.trackCount} ${playlist.trackCount === 1 ? "recording" : "recordings"}`} />
              </li>
            ))}
          </CollectionGrid>
          <CollectionPagination href="/playlists" page={result.page} pages={result.pages} label="Public playlist" params={{ q: query }} />
        </section>
      ) : (
        <div className="ui-empty library-empty-card">
          <span className="ui-empty-icon"><ListMusic size={24} aria-hidden="true" /></span>
          <h2>{query ? "No public playlists match." : "No public playlists just yet."}</h2>
          <p>{query ? "Try another title or description." : "When listeners share a playlist publicly, it will find a home here."}</p>
          <Link className="ui-btn" href={query ? "/playlists" : "/explore"}>{query ? "Show all playlists" : "Explore published recordings"}</Link>
        </div>
      )}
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
