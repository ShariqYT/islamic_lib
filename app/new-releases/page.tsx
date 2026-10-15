import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { listNewReleases } from "@/lib/catalog/service";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { formatReleaseDate } from "@/app/catalog/catalog-track-list";
import { z } from "zod";

export const metadata = {
  title: "New releases",
  description: "Browse the latest published nasheed albums on NasheedLibrary.",
  alternates: { canonical: "/new-releases" },
};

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
    <main className="subpage page-width discovery-page">
      <div className="section-kicker"><span>DISCOVER</span><span className="kicker-line" /> RECENTLY RELEASED
      </div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Fresh from the catalog</p>
        <h1>New releases<br /><em>to sit with.</em></h1>
        <p className="subpage-lede">Published albums, listed by their release date. Every recording has passed review.</p>
      </div>
      {unavailable || unconfigured ? <section className="catalog-empty">
        <span className="empty-label">{unconfigured ? "CATALOG IN SETUP" : "A MOMENT, PLEASE"}</span>
        <h2>{unconfigured ? "The release shelf is being connected." : "The release shelf is temporarily unavailable."}</h2>
        <p>{unconfigured ? "Published albums will appear here when the catalog is configured." : "Please try again in a little while."}</p>
      </section> : result?.items.length ? <>
        <div className="search-result-heading"><h2>{result.total} {result.total === 1 ? "release" : "releases"}</h2><span>Published albums</span></div>
        <div className="catalog-release-grid">
          {result.items.map((album) => <Link className="catalog-release-card" key={album.id} href={`/albums/${album.slug}`}>
            <span className="catalog-release-art" aria-hidden="true">♫</span>
            <span className="catalog-release-copy"><strong>{album.title}</strong><span>{album.artist.name} · {formatReleaseDate(album.releaseDate)}</span><span>{album.trackCount} published recordings</span></span>
            <span aria-hidden="true">↗</span>
          </Link>)}
        </div>
        {result.pages > 1 && <nav className="history-pagination" aria-label="New release pages">
          {result.page > 1 ? <Link className="button button-outline" href={`/new-releases?page=${result.page - 1}`}>← Newer</Link> : <span />}
          <span>Page {result.page} of {result.pages}</span>
          {result.page < result.pages ? <Link className="button button-outline" href={`/new-releases?page=${result.page + 1}`}>Older →</Link> : <span />}
        </nav>}
      </> : <section className="catalog-empty">
        <span className="empty-label">A NOTE FROM THE LIBRARY</span>
        <h2>The next releases<br />are being prepared.</h2>
        <p>There are no dated published albums yet. New releases will appear here after review.</p>
        <Link className="text-link dark-link" href="/explore">Explore published recordings <span aria-hidden="true">→</span></Link>
      </section>}
    </main>
  );
}

function Loading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function NewReleasesPage(props: Props) {
  return <Suspense fallback={<Loading />}><NewReleasesContent {...props} /></Suspense>;
}
