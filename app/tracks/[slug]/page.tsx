import Link from "next/link";
import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { io } from "next/cache";
import { TrackActions } from "@/app/explore/track-actions";
import { CatalogArtwork } from "@/app/catalog/catalog-artwork";
import { SyncedLyrics } from "@/app/tracks/synced-lyrics";
import { formatDuration, formatReleaseDate } from "@/app/catalog/catalog-track-list";
import { getPublishedTrackBySlug } from "@/lib/catalog/service";

const getTrack = cache((slug: string) => getPublishedTrackBySlug(slug));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  await io();
  const track = await getTrack(slug);
  if (!track) return { title: "Track not found" };
  return {
    title: track.title,
    alternates: { canonical: `/tracks/${encodeURIComponent(track.slug)}` },
    description: track.description?.slice(0, 160) || `${track.title} by ${track.primaryArtist.name}. Listen to this reviewed ${track.language} nasheed.`,
    openGraph: {
      type: "website",
      siteName: "NasheedLibrary",
      title: `${track.title} | NasheedLibrary`,
      description: track.description?.slice(0, 160) || `A published recording by ${track.primaryArtist.name}.`,
      images: [{ url: "/brand/nasheedlibrary-opengraph.png", width: 1200, height: 630, alt: "NasheedLibrary — a considered home for nasheeds." }],
    },
  };
}

async function TrackContent({ params }: Props) {
  const { slug } = await params;
  await io();
  const track = await getTrack(slug);
  if (!track) notFound();

  return (
    <main className="subpage page-width catalog-detail-page">
      <div className="section-kicker"><span>RECORDING</span><span className="kicker-line" /> APPROVED FOR LISTENING</div>
      <div className="catalog-detail-heading catalog-track-heading">
        <CatalogArtwork src={track.artworkUrl} title={track.title} className="catalog-release-art catalog-track-art" />
        <p className="eyebrow"><span className="eyebrow-dot" /> {track.language} nasheed</p>
        <h1>{track.title}</h1>
        {track.transliteration && <p className="catalog-transliteration">{track.transliteration}</p>}
        <p className="catalog-byline"><Link href={`/artists/${track.primaryArtist.slug}`}>{track.primaryArtist.name}</Link>
          {track.album && <> · <Link href={`/albums/${track.album.slug}`}>{track.album.title}</Link></>}
        </p>
        <p className="catalog-detail-meta">{formatDuration(track.durationSeconds)} · {formatReleaseDate(track.releaseDate)}</p>
        {track.description && <p className="catalog-track-description">{track.description}</p>}
        {track.credits && <p className="catalog-track-credits">Credits: {track.credits}</p>}
        <TrackActions track={track} />
        <Link className="copyright-report-link" href={`/copyright/report?track=${encodeURIComponent(track.id)}`}>Report a rights concern with this recording</Link>
      </div>
      {track.lyrics && <section className="catalog-detail-section lyrics-section" aria-labelledby="lyrics-title">
        <div className="search-result-heading"><h2 id="lyrics-title">Words</h2><span>{track.lyrics.language}</span></div>
        {track.lyrics.unsyncedText && <div className="lyrics-column"><h3>Lyrics</h3><p className="lyrics-text">{track.lyrics.unsyncedText}</p></div>}
        {track.lyrics.unsyncedTranslation && <div className="lyrics-column"><h3>Translation</h3><p className="lyrics-text">{track.lyrics.unsyncedTranslation}</p></div>}
        {track.lyrics.lines.length > 0 && <SyncedLyrics track={track} lines={track.lyrics.lines} />}
      </section>}
    </main>
  );
}

function TrackLoading() {
  return <main className="subpage page-width" aria-busy="true"><p className="subpage-lede">Loading recording details…</p></main>;
}

export default function TrackPage({ params }: Props) {
  return <Suspense fallback={<TrackLoading />}><TrackContent params={params} /></Suspense>;
}
