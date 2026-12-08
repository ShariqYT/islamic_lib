import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { Suspense, cache } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Globe2, Link2, ListMusic, Music2 } from "lucide-react";
import { collectionLanguages, formatListeningTime, languageSummary } from "@/app/catalog/catalog-track-list";
import { CollectionCover, CollectionHero, SectionHeader } from "@/app/ui/collection-card";
import { CopyLinkButton, PlayAllButton } from "@/app/ui/collection-actions";
import { TrackCard, TrackList } from "@/app/ui/track-card";
import { getPublicPlaylist } from "@/lib/library/service";
import { JsonLd } from "@/app/ui/json-ld";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";
import { breadcrumbNode, jsonLdGraph, musicPlaylistNode } from "@/lib/seo/json-ld";
import { objectIdSchema } from "@/lib/validation/library";
import { Pagination } from "@/app/ui/pagination";
import { parsePageParam } from "@/lib/ui/page-window";

const getVisiblePlaylist = cache((playlistId: string) => getPublicPlaylist(playlistId));
type Props = { params: Promise<{ lang: string; playlistId: string }> };
type PageProps = Props & { searchParams: Promise<{ page?: string | string[] }> };
const tracksPerPage = 50;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, playlistId: rawId } = await params;
  const id = objectIdSchema.safeParse(rawId);
  if (!id.success) return { title: "Playlist not found" };
  await io();
  const playlist = await getVisiblePlaylist(id.data);
  if (!playlist) return { title: "Playlist not found" };
  const description = playlist.description || `Listen to ${playlist.tracks.length} recordings in this IslamicLib playlist.`;
  if (playlist.visibility !== "PUBLIC") {
    // Unlisted playlists stay shareable but must never enter an index.
    return { title: playlist.title, description, robots: { index: false, follow: false } };
  }
  return pageMetadata({ path: `/playlists/${id.data}`, title: playlist.title, description, locale: isLocale(lang) ? lang : undefined, image: null });
}

async function PublicPlaylistContent({ params, searchParams }: PageProps) {
  const [{ playlistId: rawId }, query] = await Promise.all([params, searchParams]);
  const id = objectIdSchema.safeParse(rawId);
  if (!id.success) notFound();
  await io();
  const playlist = await getVisiblePlaylist(id.data);
  if (!playlist) notFound();

  const tracks = playlist.tracks.map(({ track }) => track);
  const totalSeconds = tracks.reduce((sum, track) => sum + track.durationSeconds, 0);
  const languages = collectionLanguages(tracks);
  const unlisted = playlist.visibility === "UNLISTED";
  const pages = Math.max(1, Math.ceil(tracks.length / tracksPerPage));
  const page = Math.min(parsePageParam(query.page), pages);
  const offset = (page - 1) * tracksPerPage;

  return (
    <>
      <JsonLd
        data={jsonLdGraph([
          musicPlaylistNode({
            title: playlist.title,
            id: String(id.data),
            description: playlist.description ?? null,
            tracks: tracks.map((track) => ({ title: track.title, slug: track.slug })),
          }),
          breadcrumbNode([
            { name: "Home", path: "/" },
            { name: "Playlists", path: "/playlists" },
            { name: playlist.title, path: `/playlists/${id.data}` },
          ]),
        ])}
      />
    <main className="subpage page-width playlist-detail-page public-playlist-page collection-page">
      <div className="section-kicker"><span>COMMUNITY PLAYLIST</span><span className="kicker-line" /> {unlisted ? "UNLISTED LINK" : "PUBLIC"}</div>
      <CollectionHero
        id="public-playlist-title"
        cover={<CollectionCover kind="playlist" title={playlist.title} size="lg" />}
        badge={<span className="ui-badge">{unlisted ? <Link2 size={13} aria-hidden="true" /> : <Globe2 size={13} aria-hidden="true" />} {unlisted ? "Unlisted playlist" : "Public playlist"}</span>}
        title={playlist.title}
        description={playlist.description || undefined}
        stats={[
          { label: tracks.length === 1 ? "Recording" : "Recordings", value: tracks.length },
          { label: "Total length", value: totalSeconds ? formatListeningTime(totalSeconds) : "—" },
          ...(languages.length ? [{ label: languageSummary(languages), value: languages.length }] : []),
          { label: "Last updated", value: new Date(playlist.updatedAt).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) },
        ]}
        actions={<>
          <PlayAllButton tracks={tracks} context={playlist.title} />
          <CopyLinkButton label="Copy link" copiedMessage="Playlist link copied" />
        </>}
      />
      <section className="track-section" aria-labelledby="public-playlist-tracks">
        <SectionHeader id="public-playlist-tracks" title="Track list" description="Only recordings that are currently published are shown." aside={<Link className="ui-btn ui-btn-ghost ui-btn-sm" href="/playlists"><ListMusic size={14} aria-hidden="true" /> More playlists</Link>} />
        {tracks.length ? <TrackList label={`${playlist.title} track list`}>
          {tracks.slice(offset, offset + tracksPerPage).map((track, index) => <li key={track.id}><TrackCard track={track} position={offset + index + 1} /></li>)}
        </TrackList> : <div className="ui-empty library-empty-card"><span className="ui-empty-icon"><Music2 size={24} aria-hidden="true" /></span><h3>Nothing to play right now.</h3><p>This playlist doesn’t have any currently published recordings.</p><Link className="ui-btn" href="/explore">Explore the library</Link></div>}
        <Pagination href={`/playlists/${id.data}`} page={page} pages={pages} label={`${playlist.title} track list`} total={tracks.length} noun={["recording", "recordings"]} anchor="public-playlist-tracks" />
      </section>
    </main>
    </>
  );
}

function PublicPlaylistLoading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function PublicPlaylistPage({ params, searchParams }: PageProps) {
  return <Suspense fallback={<PublicPlaylistLoading />}><PublicPlaylistContent params={params} searchParams={searchParams} /></Suspense>;
}
