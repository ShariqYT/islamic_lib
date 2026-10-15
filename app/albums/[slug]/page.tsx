import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { io } from "next/cache";
import { CatalogTrackList, formatReleaseDate } from "@/app/catalog/catalog-track-list";
import { SaveToLibraryButton } from "@/app/catalog/save-to-library-button";
import { getPublishedAlbumBySlug } from "@/lib/catalog/service";

const getAlbum = cache((slug: string) => getPublishedAlbumBySlug(slug));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  await io();
  const album = await getAlbum(slug);
  if (!album) return { title: "Release not found" };
  return {
    title: album.title,
    alternates: { canonical: `/albums/${encodeURIComponent(album.slug)}` },
    description: `${album.title} by ${album.artist.name}. Listen to reviewed recordings on NasheedLibrary.`,
    openGraph: {
      type: "website",
      siteName: "NasheedLibrary",
      title: `${album.title} | NasheedLibrary`,
      description: `A published release by ${album.artist.name}.`,
      images: [{ url: "/brand/nasheedlibrary-opengraph.png", width: 1200, height: 630, alt: "NasheedLibrary — a considered home for nasheeds." }],
    },
  };
}

async function AlbumContent({ params }: Props) {
  const { slug } = await params;
  await io();
  const album = await getAlbum(slug);
  if (!album) notFound();

  return (
    <main className="subpage page-width catalog-detail-page">
      <div className="section-kicker"><span>RELEASE</span><span className="kicker-line" /> PUBLISHED CATALOG</div>
      <div className="catalog-detail-heading catalog-album-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Album</p>
        <span className="catalog-release-art catalog-album-art" aria-hidden="true">♫</span>
        <h1>{album.title}</h1>
        <p className="catalog-byline"><Link href={`/artists/${album.artist.slug}`}>{album.artist.name}</Link></p>
        <p className="catalog-detail-meta">{formatReleaseDate(album.releaseDate)} · {album.tracks.length} recordings</p>
        <SaveToLibraryButton entity="album" id={album.id} />
      </div>
      <section className="catalog-detail-section" aria-labelledby="album-tracks">
        <div className="search-result-heading"><h2 id="album-tracks">Track list</h2><span>Reviewed and approved</span></div>
        <CatalogTrackList tracks={album.tracks} label={`${album.title} track list`} />
      </section>
    </main>
  );
}

function AlbumLoading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function AlbumPage({ params }: Props) {
  return <Suspense fallback={<AlbumLoading />}><AlbumContent params={params} /></Suspense>;
}
