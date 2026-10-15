import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { Suspense, cache } from "react";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { TrackActions } from "@/app/explore/track-actions";
import { formatDuration } from "@/app/catalog/catalog-track-list";
import { getPublicPlaylist } from "@/lib/library/service";
import { objectIdSchema } from "@/lib/validation/library";

const getVisiblePlaylist = cache((playlistId: string) => getPublicPlaylist(playlistId));
type Props = { params: Promise<{ playlistId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { playlistId: rawId } = await params;
  const id = objectIdSchema.safeParse(rawId);
  if (!id.success) return { title: "Playlist not found" };
  await io();
  const playlist = await getVisiblePlaylist(id.data);
  if (!playlist) return { title: "Playlist not found" };
  return {
    title: playlist.title,
    description: playlist.description || `Listen to ${playlist.tracks.length} recordings in this NasheedLibrary playlist.`,
    alternates: playlist.visibility === "PUBLIC" ? { canonical: `/playlists/${id.data}` } : undefined,
    robots: playlist.visibility === "UNLISTED" ? { index: false, follow: false } : undefined,
    openGraph: {
      type: "website",
      siteName: "NasheedLibrary",
      title: `${playlist.title} | NasheedLibrary`,
      description: playlist.description || `Listen to ${playlist.tracks.length} recordings in this NasheedLibrary playlist.`,
      images: [{ url: "/brand/nasheedlibrary-opengraph.png", width: 1200, height: 630, alt: "NasheedLibrary — a considered home for nasheeds." }],
    },
  };
}

async function PublicPlaylistContent({ params }: Props) {
  const { playlistId: rawId } = await params;
  const id = objectIdSchema.safeParse(rawId);
  if (!id.success) notFound();
  await io();
  const playlist = await getVisiblePlaylist(id.data);
  if (!playlist) notFound();

  return (
    <main className="subpage page-width playlist-detail-page public-playlist-page">
      <div className="section-kicker"><span>COMMUNITY PLAYLIST</span><span className="kicker-line" /> {playlist.visibility === "UNLISTED" ? "UNLISTED LINK" : "PUBLIC"}</div>
      <div className="playlist-detail-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> {playlist.tracks.length} {playlist.tracks.length === 1 ? "recording" : "recordings"}</p>
        <h1>{playlist.title}</h1>
        {playlist.description && <p className="subpage-lede">{playlist.description}</p>}
      </div>
      <section className="playlist-editor-tracks" aria-labelledby="public-playlist-tracks">
        <div className="search-result-heading"><h2 id="public-playlist-tracks">Track list</h2><Link className="text-link dark-link" href="/explore">Explore the library <span aria-hidden="true">→</span></Link></div>
        {playlist.tracks.length ? <ol className="playlist-editor-list public-playlist-list">
          {playlist.tracks.map(({ track }, index) => <li key={track.id}>
            <span className="catalog-track-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <div className="playlist-editor-track-copy"><Link href={`/tracks/${track.slug}`}>{track.title}</Link><span><Link href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link> · {track.language}</span></div>
            <span className="track-meta">{formatDuration(track.durationSeconds)}</span>
            <TrackActions track={track} />
          </li>)}
        </ol> : <p className="library-empty">This playlist does not have any currently published tracks.</p>}
      </section>
    </main>
  );
}

function PublicPlaylistLoading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function PublicPlaylistPage({ params }: Props) {
  return <Suspense fallback={<PublicPlaylistLoading />}><PublicPlaylistContent params={params} /></Suspense>;
}
