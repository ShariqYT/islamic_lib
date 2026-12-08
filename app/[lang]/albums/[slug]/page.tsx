import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { io } from "next/cache";
import { Disc3 } from "lucide-react";
import { CatalogTrackList, collectionLanguages, formatListeningTime, languageSummary } from "@/app/catalog/catalog-track-list";
import { SaveToLibraryButton } from "@/app/catalog/save-to-library-button";
import { CollectionCover, CollectionHero, SectionHeader } from "@/app/ui/collection-card";
import { CopyLinkButton, PlayAllButton } from "@/app/ui/collection-actions";
import { getPublishedAlbumBySlug } from "@/lib/catalog/service";
import { JsonLd } from "@/app/ui/json-ld";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";
import { breadcrumbNode, jsonLdGraph, musicAlbumNode } from "@/lib/seo/json-ld";

const getAlbum = cache((slug: string) => getPublishedAlbumBySlug(slug));

type Props = { params: Promise<{ lang: string; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  await io();
  const album = await getAlbum(slug);
  if (!album) return { title: "Release not found", robots: { index: false, follow: false } };
  return pageMetadata({
    path: `/albums/${encodeURIComponent(album.slug)}`,
    title: album.title,
    description: `${album.title} by ${album.artist.name} — ${album.tracks.length} reviewed ${album.tracks.length === 1 ? "recording" : "recordings"} on IslamicLib.`,
    locale: isLocale(lang) ? lang : undefined,
    image: null,
  });
}

async function AlbumContent({ params }: Props) {
  const { slug } = await params;
  await io();
  const album = await getAlbum(slug);
  if (!album) notFound();

  const totalSeconds = album.tracks.reduce((sum, track) => sum + track.durationSeconds, 0);
  const languages = collectionLanguages(album.tracks);
  const coverArtwork = album.tracks.find((track) => track.artworkUrl)?.artworkUrl ?? null;

  return (
    <main className="subpage page-width catalog-detail-page collection-page">
      <JsonLd
        data={jsonLdGraph([
          musicAlbumNode({
            title: album.title,
            slug: album.slug,
            artistName: album.artist.name,
            description: null,
            releaseDate: album.releaseDate ?? null,
            tracks: album.tracks.map((track) => ({ title: track.title, slug: track.slug, durationSeconds: track.durationSeconds })),
            artworkUrl: coverArtwork,
          }),
          breadcrumbNode([
            { name: "Home", path: "/" },
            { name: "Albums", path: "/albums" },
            { name: album.title, path: `/albums/${encodeURIComponent(album.slug)}` },
          ]),
        ])}
      />
      <div className="section-kicker"><span>RELEASE</span><span className="kicker-line" /> PUBLISHED CATALOG</div>
      <CollectionHero
        id="album-title"
        cover={<CollectionCover kind="album" title={album.title} size="lg" artworkUrl={coverArtwork} />}
        badge={<span className="ui-badge"><Disc3 size={13} aria-hidden="true" /> Album</span>}
        title={album.title}
        byline={<>by <Link href={`/artists/${album.artist.slug}`}>{album.artist.name}</Link></>}
        stats={[
          { label: album.tracks.length === 1 ? "Recording" : "Recordings", value: album.tracks.length },
          { label: "Total length", value: totalSeconds ? formatListeningTime(totalSeconds) : "—" },
          { label: "Released", value: album.releaseDate ? new Date(album.releaseDate).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "—" },
          ...(languages.length ? [{ label: languageSummary(languages), value: languages.length }] : []),
        ]}
        actions={<>
          <PlayAllButton tracks={album.tracks} context={`${album.title} · ${album.artist.name}`} />
          <SaveToLibraryButton entity="album" id={album.id} name={album.title} size="lg" />
          <CopyLinkButton label="Copy link" copiedMessage="Album link copied" />
        </>}
      />
      <section className="track-section" aria-labelledby="album-tracks">
        <SectionHeader id="album-tracks" title="Track list" description="Every recording on this release has been reviewed and approved." aside={<span className="ui-badge library-section-count">{album.tracks.length} {album.tracks.length === 1 ? "recording" : "recordings"}</span>} />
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
