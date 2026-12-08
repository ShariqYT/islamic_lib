import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { io } from "next/cache";
import { Disc3, Mic2, Search } from "lucide-react";
import { CatalogTrackList, collectionLanguages, formatListeningTime, formatReleaseDate, languageSummary } from "@/app/catalog/catalog-track-list";
import { SaveToLibraryButton } from "@/app/catalog/save-to-library-button";
import { CollectionCard, CollectionCover, CollectionGrid, CollectionHero, SectionHeader } from "@/app/ui/collection-card";
import { CopyLinkButton, PlayAllButton } from "@/app/ui/collection-actions";
import { getPublishedArtistBySlug } from "@/lib/catalog/service";
import { Pagination } from "@/app/ui/pagination";
import { parsePageParam } from "@/lib/ui/page-window";
import { JsonLd } from "@/app/ui/json-ld";
import { absoluteUrl, pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";
import { breadcrumbNode, jsonLdGraph } from "@/lib/seo/json-ld";

const getArtist = cache((slug: string) => getPublishedArtistBySlug(slug));

type Props = { params: Promise<{ lang: string; slug: string }> };
type PageProps = Props & { searchParams: Promise<{ page?: string | string[] }> };
const tracksPerPage = 24;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  await io();
  const artist = await getArtist(slug);
  if (!artist) return { title: "Artist not found", robots: { index: false, follow: false } };
  return pageMetadata({
    path: `/artists/${encodeURIComponent(artist.slug)}`,
    title: artist.name,
    description: artist.biography?.slice(0, 160) || `Explore published devotional recordings by ${artist.name} on IslamicLib.`,
    locale: isLocale(lang) ? lang : undefined,
    image: null,
  });
}

async function ArtistContent({ params, searchParams }: PageProps) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  await io();
  const artist = await getArtist(slug);
  if (!artist) notFound();
  const pages = Math.max(1, Math.ceil(artist.tracks.length / tracksPerPage));
  const page = Math.min(parsePageParam(query.page), pages);
  const pageTracks = artist.tracks.slice((page - 1) * tracksPerPage, page * tracksPerPage);

  const totalSeconds = artist.tracks.reduce((sum, track) => sum + track.durationSeconds, 0);
  const languages = collectionLanguages(artist.tracks);

  return (
    <main className="subpage page-width catalog-detail-page collection-page">
      <JsonLd
        data={jsonLdGraph([
          {
            "@type": "MusicGroup",
            "@id": `${absoluteUrl(`/artists/${encodeURIComponent(artist.slug)}`)}#artist`,
            name: artist.name,
            url: absoluteUrl(`/artists/${encodeURIComponent(artist.slug)}`),
            description: artist.biography?.slice(0, 300) || undefined,
            image: artist.tracks.find((track) => track.artworkUrl)?.artworkUrl
              ? absoluteUrl(artist.tracks.find((track) => track.artworkUrl)!.artworkUrl!)
              : undefined,
            track: artist.tracks.slice(0, 100).map((track) => ({
              "@type": "MusicRecording",
              name: track.title,
              url: absoluteUrl(`/tracks/${encodeURIComponent(track.slug)}`),
            })),
          },
          breadcrumbNode([
            { name: "Home", path: "/" },
            { name: "Artists", path: "/artists" },
            { name: artist.name, path: `/artists/${encodeURIComponent(artist.slug)}` },
          ]),
        ])}
      />
      <div className="section-kicker"><span>ARTIST</span><span className="kicker-line" /> PUBLISHED CATALOG</div>
      <CollectionHero
        id="artist-name"
        cover={<CollectionCover kind="artist" title={artist.name} size="lg" />}
        badge={<span className="ui-badge"><Mic2 size={13} aria-hidden="true" /> Artist</span>}
        title={artist.name}
        byline={artist.aliases.length > 0 ? <>Also known as {artist.aliases.join(" · ")}</> : undefined}
        description={artist.biography || undefined}
        stats={[
          { label: artist.albums.length === 1 ? "Published release" : "Published releases", value: artist.albums.length },
          { label: artist.tracks.length === 1 ? "Recording" : "Recordings", value: artist.tracks.length },
          { label: "Total length", value: totalSeconds ? formatListeningTime(totalSeconds) : "—" },
          ...(languages.length ? [{ label: languageSummary(languages), value: languages.length }] : []),
        ]}
        actions={<>
          <PlayAllButton tracks={artist.tracks} context={artist.name} />
          <SaveToLibraryButton entity="artist" id={artist.id} name={artist.name} size="lg" />
          <CopyLinkButton label="Copy link" copiedMessage="Artist link copied" />
        </>}
      />
      <section className="track-section" aria-labelledby="artist-releases">
        <SectionHeader id="artist-releases" title="Releases" description={`Albums published by ${artist.name}`} aside={<Link className="ui-btn ui-btn-ghost ui-btn-sm" href={`/search?artist=${encodeURIComponent(artist.name)}`}><Search size={14} aria-hidden="true" /> Search this artist</Link>} />
        {artist.albums.length ? <CollectionGrid label={`${artist.name} releases`}>
          {artist.albums.map((album) => <li key={album.slug}>
            <CollectionCard kind="album" href={`/albums/${album.slug}`} title={album.title} subtitle={formatReleaseDate(album.releaseDate)} />
          </li>)}
        </CollectionGrid> : <div className="ui-empty library-empty-card"><span className="ui-empty-icon"><Disc3 size={24} aria-hidden="true" /></span><h3>No published albums yet.</h3><p>Singles by {artist.name} are listed under recordings below.</p></div>}
      </section>
      <section className="track-section" aria-labelledby="artist-tracks">
        <SectionHeader id="artist-tracks" title="Recordings" description="Approved and available to listen" aside={<span className="ui-badge library-section-count">{artist.tracks.length} {artist.tracks.length === 1 ? "recording" : "recordings"}</span>} />
        <CatalogTrackList tracks={pageTracks} startIndex={(page - 1) * tracksPerPage} label={`${artist.name} recordings`} />
        <Pagination href={`/artists/${encodeURIComponent(artist.slug)}`} page={page} pages={pages} label={`${artist.name} recordings`} total={artist.tracks.length} noun={["recording", "recordings"]} anchor="artist-tracks" />
      </section>
    </main>
  );
}

function ArtistLoading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function ArtistPage({ params, searchParams }: PageProps) {
  return <Suspense fallback={<ArtistLoading />}><ArtistContent params={params} searchParams={searchParams} /></Suspense>;
}
