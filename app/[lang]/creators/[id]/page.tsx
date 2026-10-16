import { PageLoading } from "@/app/ui/page-loading";
import Link from "next/link";
import { cache, Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { io } from "next/cache";
import { ArrowLeft, BadgeCheck, ExternalLink, Globe2, Info } from "lucide-react";
import { CatalogTrackList, formatListeningTime, languageSummary } from "@/app/catalog/catalog-track-list";
import { getPublicCreatorById } from "@/lib/creator/service";
import { avatarToneFor, initialsFor } from "@/app/ui/initials";
import { CreatorActions } from "@/app/[lang]/creators/[id]/creator-actions";
import { Pagination } from "@/app/ui/pagination";
import { parsePageParam } from "@/lib/ui/page-window";
import { SadaqahJar } from "@/app/[lang]/creators/sadaqah-jar";

type Props = { params: Promise<{ id: string }> };
type PageProps = Props & { searchParams: Promise<{ page?: string | string[] }> };
const tracksPerPage = 24;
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

function hostnameOf(url: string) {
  try { return new URL(url).hostname.replace(/^www\./u, ""); } catch { return url; }
}

async function CreatorContent({ params, searchParams }: PageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  await io();
  const creator = await getCreator(id);
  if (!creator) notFound();
  const pages = Math.max(1, Math.ceil(creator.releases.length / tracksPerPage));
  const page = Math.min(parsePageParam(query.page), pages);
  const pageTracks = creator.releases.slice((page - 1) * tracksPerPage, page * tracksPerPage);
  const totalSeconds = creator.releases.reduce((sum, track) => sum + track.durationSeconds, 0);
  const languages = [...new Set(creator.releases.map((track) => track.language))];

  return (
    <main className="subpage page-width catalog-detail-page creator-profile-page">
      <div className="section-kicker"><span>CREATOR PROFILE</span><span className="kicker-line" /> REVIEWED BY NASHEEDLIBRARY</div>
      <section className="creator-hero" aria-labelledby="creator-name">
        <span className="ui-avatar ui-avatar-xl" data-tone={avatarToneFor(creator.displayName)} aria-hidden="true">{initialsFor(creator.displayName)}</span>
        <div>
          <span className="ui-badge" data-tone="success"><BadgeCheck size={13} aria-hidden="true" /> Verified creator</span>
          <h1 id="creator-name">{creator.displayName}</h1>
          {creator.biography ? <p className="creator-hero-bio">{creator.biography}</p> : <p className="creator-hero-bio">This creator hasn’t added a biography yet.</p>}
          <div className="creator-hero-stats">
            <div className="creator-stat"><strong>{creator.releases.length}</strong><span>{creator.releases.length === 1 ? "Approved recording" : "Approved recordings"}</span></div>
            <div className="creator-stat"><strong>{totalSeconds ? formatListeningTime(totalSeconds) : "—"}</strong><span>Total listening time</span></div>
            <div className="creator-stat"><strong>{languages.length || "—"}</strong><span>{languages.length ? languageSummary(languages) : "Languages"}</span></div>
            {creator.verifiedAt ? <div className="creator-stat"><strong><time dateTime={new Date(creator.verifiedAt).toISOString()}>{new Date(creator.verifiedAt).toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" })}</time></strong><span>Profile verified</span></div> : null}
          </div>
          <CreatorActions name={creator.displayName} tracks={creator.releases} />
          {creator.websiteUrl || creator.socialLinks.length ? (
            <div className="creator-links-row">
              {creator.websiteUrl ? <a href={creator.websiteUrl} target="_blank" rel="noopener noreferrer"><Globe2 size={14} aria-hidden="true" /> Website <ExternalLink size={12} aria-hidden="true" /></a> : null}
              {creator.socialLinks.map((url) => <a href={url} key={url} target="_blank" rel="noopener noreferrer">{hostnameOf(url)} <ExternalLink size={12} aria-hidden="true" /></a>)}
            </div>
          ) : null}
          <p className="creator-note"><Info size={14} aria-hidden="true" /> Verification applies to this profile. Catalog recordings are reviewed separately.</p>
        </div>
      </section>
      <SadaqahJar name={creator.displayName} support={creator.support} />
      <section className="track-section" aria-labelledby="creator-recordings">
        <header className="track-section-header">
          <div><h2 id="creator-recordings">Approved recordings</h2><p>Currently public in the catalog</p></div>
        </header>
        <CatalogTrackList tracks={pageTracks} startIndex={(page - 1) * tracksPerPage} label={`${creator.displayName} recordings`} />
        <Pagination href={`/creators/${encodeURIComponent(creator.id)}`} page={page} pages={pages} label={`${creator.displayName} recordings`} total={creator.releases.length} noun={["recording", "recordings"]} anchor="creator-recordings" />
      </section>
      <Link className="ui-btn ui-btn-ghost creator-back" href="/creators"><ArrowLeft size={16} aria-hidden="true" /> Back to verified creators</Link>
    </main>
  );
}

function Loading() {
  return <PageLoading variant="catalog" label="Finding your next listen" />;
}

export default function CreatorPage({ params, searchParams }: PageProps) {
  return <Suspense fallback={<Loading />}><CreatorContent params={params} searchParams={searchParams} /></Suspense>;
}
