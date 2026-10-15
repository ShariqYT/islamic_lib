import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { io } from "next/cache";
import { CatalogTrackList, formatReleaseDate } from "@/app/catalog/catalog-track-list";
import { SaveToLibraryButton } from "@/app/catalog/save-to-library-button";
import { getPublishedArtistBySlug } from "@/lib/catalog/service";

const getArtist = cache((slug: string) => getPublishedArtistBySlug(slug));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  await io();
  const artist = await getArtist(slug);
  if (!artist) return { title: "Artist not found" };
  return {
    title: artist.name,
    alternates: { canonical: `/artists/${encodeURIComponent(artist.slug)}` },
    description: artist.biography?.slice(0, 160) || `Explore published nasheeds by ${artist.name}.`,
    openGraph: {
      type: "website",
      siteName: "NasheedLibrary",
      title: `${artist.name} | NasheedLibrary`,
      description: `Published recordings and releases by ${artist.name}.`,
      images: [{ url: "/brand/nasheedlibrary-opengraph.png", width: 1200, height: 630, alt: "NasheedLibrary — a considered home for nasheeds." }],
    },
  };
}

async function ArtistContent({ params }: Props) {
  const { slug } = await params;
  await io();
  const artist = await getArtist(slug);
  if (!artist) notFound();

  return (
    <main className="subpage page-width catalog-detail-page">
      <div className="section-kicker"><span>ARTIST</span><span className="kicker-line" /> PUBLISHED CATALOG</div>
      <div className="catalog-detail-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> NasheedLibrary artist</p>
        <h1>{artist.name}</h1>
        {artist.aliases.length > 0 && <p className="catalog-aliases">Also known as {artist.aliases.join(" · ")}</p>}
        {artist.biography && <p className="subpage-lede catalog-biography">{artist.biography}</p>}
        <p className="catalog-detail-meta">{artist.albums.length} {artist.albums.length === 1 ? "published release" : "published releases"} · {artist.tracks.length} recordings shown</p>
        <SaveToLibraryButton entity="artist" id={artist.id} />
      </div>
      <section className="catalog-detail-section" aria-labelledby="artist-releases">
        <div className="search-result-heading"><h2 id="artist-releases">Releases</h2><Link className="text-link dark-link" href={`/search?artist=${encodeURIComponent(artist.name)}`}>Search this artist <span aria-hidden="true">→</span></Link></div>
        {artist.albums.length ? <div className="catalog-release-grid">
          {artist.albums.map((album) => <Link className="catalog-release-card" key={album.slug} href={`/albums/${album.slug}`}>
            <span className="catalog-release-art" aria-hidden="true">♫</span>
            <span className="catalog-release-copy"><strong>{album.title}</strong><span>{formatReleaseDate(album.releaseDate)}</span></span>
            <span aria-hidden="true">↗</span>
          </Link>)}
        </div> : <p className="library-empty">No published albums are listed for this artist yet.</p>}
      </section>
      <section className="catalog-detail-section" aria-labelledby="artist-tracks">
        <div className="search-result-heading"><h2 id="artist-tracks">Recordings</h2><span>Approved and available to listen</span></div>
        <CatalogTrackList tracks={artist.tracks} label={`${artist.name} recordings`} />
      </section>
    </main>
  );
}

function ArtistLoading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function ArtistPage({ params }: Props) {
  return <Suspense fallback={<ArtistLoading />}><ArtistContent params={params} /></Suspense>;
}
