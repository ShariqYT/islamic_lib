import Link from "next/link";
import { Suspense } from "react";
import { io } from "next/cache";
import { z } from "zod";
import { DatabaseConfigurationError } from "@/lib/config/env";
import { listPublicCreatorProfiles } from "@/lib/creator/service";

export const metadata = {
  title: "Verified creators",
  description: "Meet NasheedLibrary creators whose profiles have been reviewed and verified.",
  alternates: { canonical: "/creators" },
};

const pageSchema = z.coerce.number().int().min(1).max(10_000);
type Props = { searchParams: Promise<{ page?: string | string[] }> };

async function CreatorsContent({ searchParams }: Props) {
  await io();
  const raw = (await searchParams).page;
  const parsed = pageSchema.safeParse(Array.isArray(raw) ? "" : raw ?? "1");
  const page = parsed.success ? parsed.data : 1;
  let result: Awaited<ReturnType<typeof listPublicCreatorProfiles>> | null = null;
  let unavailable = false;
  let unconfigured = false;
  try {
    result = await listPublicCreatorProfiles(page, 24);
  } catch (error) {
    unconfigured = error instanceof DatabaseConfigurationError;
    unavailable = !unconfigured;
  }

  return (
    <main className="subpage page-width discovery-page">
      <div className="section-kicker"><span>THE PEOPLE BEHIND THE MUSIC</span><span className="kicker-line" /> VERIFIED CREATORS</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Reviewed creator profiles</p>
        <h1>Meet the voices<br /><em>behind the work.</em></h1>
        <p className="subpage-lede">These profiles were reviewed by NasheedLibrary. Verification confirms the creator profile, not ownership or rights to any particular recording.</p>
      </div>
      {unavailable || unconfigured ? <section className="catalog-empty"><span className="empty-label">{unconfigured ? "CATALOG IN SETUP" : "A MOMENT, PLEASE"}</span><h2>{unconfigured ? "The creator directory is being connected." : "The creator directory is temporarily unavailable."}</h2><p>{unconfigured ? "Verified profiles will appear when the catalog database is configured." : "Please try again in a little while."}</p></section>
        : result?.items.length ? <>
          <div className="search-result-heading"><h2>{result.total} {result.total === 1 ? "verified creator" : "verified creators"}</h2><span>Public profiles</span></div>
          <div className="creator-directory-grid">
            {result.items.map((creator) => <Link className="creator-directory-card" key={creator.id} href={`/creators/${creator.id}`}>
              <span className="creator-verified-badge"><span aria-hidden="true">✓</span> VERIFIED CREATOR</span>
              <strong>{creator.displayName}</strong>
              {creator.biography && <span>{creator.biography}</span>}
              <span className="creator-directory-open">View profile →</span>
            </Link>)}
          </div>
          {result.pages > 1 && <nav className="history-pagination" aria-label="Creator directory pages">
            {result.page > 1 ? <Link className="button button-outline" href={`/creators?page=${result.page - 1}`}>← Previous</Link> : <span />}
            <span>Page {result.page} of {result.pages}</span>
            {result.page < result.pages ? <Link className="button button-outline" href={`/creators?page=${result.page + 1}`}>Next →</Link> : <span />}
          </nav>}
        </> : <section className="catalog-empty"><span className="empty-label">A NEW CHAPTER</span><h2>Creator profiles are being prepared.</h2><p>Profiles will appear here after creator review is complete.</p><Link className="text-link dark-link" href="/explore">Explore the public catalog →</Link></section>}
    </main>
  );
}

function Loading() {
  return <main className="subpage page-width" aria-busy="true"><p className="subpage-lede">Loading verified creators…</p></main>;
}

export default function CreatorsPage(props: Props) {
  return <Suspense fallback={<Loading />}><CreatorsContent {...props} /></Suspense>;
}
