import type { Metadata } from "next";
import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { listNewReleases } from "@/lib/catalog/service";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { Disc3, ArrowRight, ArrowUpRight, CalendarDays, ShieldCheck } from "lucide-react";
import { formatReleaseDate } from "@/app/catalog/catalog-track-list";
import { CollectionPagination } from "@/app/(site)/library/collection-pagination";
import { CollectionCard, CollectionGrid, SectionHeader } from "@/app/ui/collection-card";
import { z } from "zod";
import { pageMetadata } from "@/lib/seo/site";

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({
    path: "/new-releases",
    title: "New releases",
    description: "Browse the latest published nasheed albums on IslamicLib.",
  });
}

const pageSchema = z.coerce.number().int().min(1).max(10_000);
type Props = { searchParams: Promise<{ page?: string | string[] }> };

async function NewReleasesContent({ searchParams }: Props) {
  await io();
  const raw = (await searchParams).page;
  const parsedPage = pageSchema.safeParse(Array.isArray(raw) ? "" : raw ?? "1");
  const page = parsedPage.success ? parsedPage.data : 1;
  let result: Awaited<ReturnType<typeof listNewReleases>> | null = null;
  let unavailable = false;
  let unconfigured = false;
  try {
    result = await listNewReleases(page, 24);
  } catch (error) {
    unconfigured = error instanceof DatabaseConfigurationError;
    unavailable = !unconfigured;
  }

  return (
    <main className="subpage page-width discovery-page collection-page releases-page">
      <div className="section-kicker"><span>DISCOVER</span><span className="kicker-line" /> RECENTLY RELEASED</div>
      <section className="releases-hero" aria-labelledby="releases-title">
        <div className="releases-hero-copy">
          <p className="releases-overline"><span /> THE RELEASE SHELF</p>
          <h1 id="releases-title">New releases<br /><em>to sit with.</em></h1>
          <p>Make room for something new. Explore published albums, thoughtfully arranged by their release date.</p>
          <a className="releases-hero-link" href="#release-shelf">Browse the shelf <span><ArrowRight size={18} aria-hidden="true" /></span></a>
        </div>
        <div className="releases-visual" aria-hidden="true">
          <div className="releases-sleeve releases-sleeve-back" />
          <div className="releases-sleeve releases-sleeve-front"><span>ISLAMICLIB <i> / </i> DISCOVER</span><Disc3 size={80} strokeWidth={0.8} /><small>THE RELEASE SHELF</small></div>
          <div className="releases-visual-caption">A LITTLE SPACE FOR <strong>NEW LISTENING.</strong></div>
        </div>
      </section>
      <div className="releases-context" id="release-shelf">
        <div><CalendarDays size={18} aria-hidden="true" /><span><strong>Newest first</strong><small>Ordered by release date</small></span></div>
        <div><ShieldCheck size={18} aria-hidden="true" /><span><strong>Published albums</strong><small>Featuring reviewed recordings</small></span></div>
        <Link href="/explore">Explore the catalog <ArrowUpRight size={16} aria-hidden="true" /></Link>
      </div>
      {unavailable || unconfigured ? (
        <div className="ui-empty library-empty-card releases-empty">
          <span className="ui-empty-icon"><Disc3 size={24} aria-hidden="true" /></span>
          <h2>{unconfigured ? "The release shelf is being connected." : "The release shelf is temporarily unavailable."}</h2>
          <p>Please try again in a little while, or explore the catalog in the meantime.</p>
          <Link className="ui-btn" href="/explore">Explore published recordings <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      ) : result?.items.length ? (
        <section className="track-section" aria-labelledby="new-releases-heading">
          <SectionHeader id="new-releases-heading" title="Latest albums" description="Newest release date first." aside={<span className="ui-badge library-section-count">{result.total} {result.total === 1 ? "release" : "releases"}</span>} />
          <CollectionGrid label="New releases">
            {result.items.map((album) => (
              <li key={album.id}>
                <CollectionCard kind="album" artworkUrls={album.artworkUrls} href={`/albums/${album.slug}`} title={album.title} subtitle={<>{album.artist.name} · {formatReleaseDate(album.releaseDate)}</>} meta={`${album.trackCount} published ${album.trackCount === 1 ? "recording" : "recordings"}`} />
              </li>
            ))}
          </CollectionGrid>
          <CollectionPagination href="/new-releases" page={result.page} pages={result.pages} label="New release" />
        </section>
      ) : result && result.total > 0 ? (
        <div className="ui-empty library-empty-card releases-empty">
          <span className="ui-empty-icon"><Disc3 size={24} aria-hidden="true" /></span>
          <h2>You’ve reached the end of the shelf.</h2>
          <p>There are no releases on this page.</p>
          <Link className="ui-btn" href="/new-releases">Back to latest releases <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      ) : (
        <div className="ui-empty library-empty-card releases-empty">
          <span className="ui-empty-icon"><Disc3 size={24} aria-hidden="true" /></span>
          <h2>The next releases are being prepared.</h2>
          <p>There are no dated published albums yet. New releases will appear here after review.</p>
          <Link className="ui-btn" href="/explore">Explore published recordings <ArrowUpRight size={16} aria-hidden="true" /></Link>
        </div>
      )}
    </main>
  );
}

function Loading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function NewReleasesPage(props: Props) {
  return <Suspense fallback={<Loading />}><NewReleasesContent {...props} /></Suspense>;
}
