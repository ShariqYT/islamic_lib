import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { io } from "next/cache";
import { CatalogTrackList } from "@/app/catalog/catalog-track-list";
import { getPublicCreatorById } from "@/lib/creator/service";

type Props = { params: Promise<{ id: string }> };
const getCreator = cache((id: string) => getPublicCreatorById(id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  await io();
  const creator = await getCreator(id);
  if (!creator) return { title: "Creator not found", robots: { index: false, follow: false } };
  return {
    title: creator.displayName,
    alternates: { canonical: `/creators/${encodeURIComponent(creator.id)}` },
    description: creator.biography.slice(0, 160) || `Meet verified NasheedLibrary creator ${creator.displayName} and explore approved recordings.`,
    openGraph: {
      type: "website",
      siteName: "NasheedLibrary",
      title: `${creator.displayName} | NasheedLibrary`,
      description: `Verified creator profile and approved recordings by ${creator.displayName}.`,
      images: [{ url: "/brand/nasheedlibrary-opengraph.png", width: 1200, height: 630, alt: "NasheedLibrary — a considered home for nasheeds." }],
    },
  };
}

async function CreatorContent({ params }: Props) {
  const { id } = await params;
  await io();
  const creator = await getCreator(id);
  if (!creator) notFound();

  return (
    <main className="subpage page-width catalog-detail-page">
      <div className="section-kicker"><span>CREATOR PROFILE</span><span className="kicker-line" /> REVIEWED BY NASHEEDLIBRARY</div>
      <div className="catalog-detail-heading">
        <p className="creator-verified-badge"><span aria-hidden="true">✓</span> VERIFIED CREATOR</p>
        <h1>{creator.displayName}</h1>
        {creator.biography && <p className="subpage-lede catalog-biography">{creator.biography}</p>}
        <p className="catalog-detail-meta">{creator.releases.length} approved {creator.releases.length === 1 ? "recording" : "recordings"} shown</p>
        {creator.verifiedAt && <p className="catalog-detail-meta">Profile verified <time dateTime={new Date(creator.verifiedAt).toISOString()}>{new Date(creator.verifiedAt).toLocaleDateString()}</time></p>}
        <div className="creator-public-links">
          {creator.websiteUrl && <a href={creator.websiteUrl} target="_blank" rel="noopener noreferrer">Website ↗</a>}
          {creator.socialLinks.map((url) => <a href={url} key={url} target="_blank" rel="noopener noreferrer">{new URL(url).hostname} ↗</a>)}
        </div>
        <p className="creator-verification-note">Verification applies to this profile. Catalog recordings are reviewed separately.</p>
      </div>
      <section className="catalog-detail-section" aria-labelledby="creator-recordings">
        <div className="search-result-heading"><h2 id="creator-recordings">Approved recordings</h2><span>Currently public</span></div>
        {creator.releases.length ? <CatalogTrackList tracks={creator.releases} label={`${creator.displayName} recordings`} /> : <p className="library-empty">No approved public recordings are currently linked to this creator profile.</p>}
      </section>
      <Link className="text-link dark-link" href="/creators">← Back to verified creators</Link>
    </main>
  );
}

function Loading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function CreatorPage({ params }: Props) {
  return <Suspense fallback={<Loading />}><CreatorContent params={params} /></Suspense>;
}
