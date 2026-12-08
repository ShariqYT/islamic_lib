import type { Metadata } from "next";
import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { listNewReleases } from "@/lib/catalog/service";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { Disc3 } from "lucide-react";
import { formatReleaseDate } from "@/app/catalog/catalog-track-list";
import { CollectionPagination } from "@/app/[lang]/library/collection-pagination";
import { CollectionCard, CollectionGrid, SectionHeader } from "@/app/ui/collection-card";
import { z } from "zod";
import { pageMetadata } from "@/lib/seo/site";
import { isLocale } from "@/lib/i18n/locales";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    path: "/new-releases",
    locale: isLocale(lang) ? lang : undefined,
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
    <main className="subpage page-width discovery-page collection-page">
      <div className="section-kicker"><span>DISCOVER</span><span className="kicker-line" /> RECENTLY RELEASED</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Fresh from the catalog</p>
        <h1>New releases<br /><em>to sit with.</em></h1>
        <p className="subpage-lede">Published albums, listed by their release date. Every recording has passed review.</p>
      </div>
      {unavailable || unconfigured ? (
        <div className="ui-empty library-empty-card">
          <span className="ui-empty-icon"><Disc3 size={24} aria-hidden="true" /></span>
          <h2>{unconfigured ? "The release shelf is being connected." : "The release shelf is temporarily unavailable."}</h2>
          <p>{unconfigured ? "Published albums will appear here when the catalog is configured." : "Please try again in a little while."}</p>
        </div>
      ) : result?.items.length ? (
        <section className="track-section" aria-labelledby="new-releases-heading">
          <SectionHeader id="new-releases-heading" title="Latest albums" description="Newest release date first." aside={<span className="ui-badge library-section-count">{result.total} {result.total === 1 ? "release" : "releases"}</span>} />
          <CollectionGrid label="New releases">
            {result.items.map((album) => (
              <li key={album.id}>
                <CollectionCard kind="album" href={`/albums/${album.slug}`} title={album.title} subtitle={<>{album.artist.name} · {formatReleaseDate(album.releaseDate)}</>} meta={`${album.trackCount} published ${album.trackCount === 1 ? "recording" : "recordings"}`} />
              </li>
            ))}
          </CollectionGrid>
          <CollectionPagination href="/new-releases" page={result.page} pages={result.pages} label="New release" />
        </section>
      ) : (
        <div className="ui-empty library-empty-card">
          <span className="ui-empty-icon"><Disc3 size={24} aria-hidden="true" /></span>
          <h2>The next releases are being prepared.</h2>
          <p>There are no dated published albums yet. New releases will appear here after review.</p>
          <Link className="ui-btn" href="/explore">Explore published recordings</Link>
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
