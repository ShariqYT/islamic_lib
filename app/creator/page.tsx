import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getOwnCreatorOverview } from "@/lib/creator/service";

export const metadata = { title: "Creator studio", alternates: { canonical: "/creator" }, robots: { index: false, follow: false } };

export const instant = false;

async function CreatorDashboardContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fcreator");
  if (!hasPermission(session.user.role, "creator:manage-own")) redirect("/library");
  const overview = await getOwnCreatorOverview(session.user.id);
  const submitted = Object.values(overview.submissions).reduce((sum, count) => sum + count, 0);
  return (
    <main className="subpage page-width creator-page">
      <div className="section-kicker"><span>CREATOR STUDIO</span><span className="kicker-line" /> YOUR WORK</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Private dashboard</p><h1>Keep your work<br /><em>in view.</em></h1><p className="subpage-lede">Review the status of your submissions, see how published recordings are being heard, and keep your creator profile current.</p></div>
      <nav className="creator-links" aria-label="Creator studio"><Link href="/creator">Overview</Link><Link href="/creator/releases">My releases</Link><Link href="/creator/analytics">Listening analytics</Link><Link href="/creator/profile">Creator profile</Link></nav>
      <section className="creator-stat-grid" aria-label="Creator overview statistics">
        <article><span>SUBMISSIONS</span><strong>{submitted}</strong><p>All statuses</p></article>
        <article><span>PUBLISHED RELEASES</span><strong>{overview.analytics.publishedReleases}</strong><p>Currently public</p></article>
        <article><span>LISTENS · 30 DAYS</span><strong>{overview.analytics.last30DaysPlays}</strong><p>Qualified plays</p></article>
        <article><span>PROFILE REVIEW</span><strong className="creator-status-value">{overview.profile?.status ?? "NOT SUBMITTED"}</strong><p>{overview.profile?.status === "VERIFIED" ? "Creator profile verified" : "Verification is reviewed by administrators"}</p></article>
      </section>
      <section className="catalog-detail-section"><div className="search-result-heading"><h2>Submission status</h2><Link href="/my-submissions" className="text-link dark-link">View submissions →</Link></div>
        {Object.keys(overview.submissions).length ? <div className="creator-status-list">{Object.entries(overview.submissions).map(([status, count]) => <div key={status}><span className={`status-pill status-${status.toLowerCase()}`}>{status.replaceAll("_", " ")}</span><strong>{count}</strong></div>)}</div> : <p className="library-empty">You have not submitted any recordings yet. <Link href="/upload">Start an upload</Link>.</p>}
      </section>
      <section className="catalog-detail-section"><div className="search-result-heading"><h2>Recent releases</h2><Link href="/creator/releases" className="text-link dark-link">All releases →</Link></div>
        {overview.releases.length ? <div className="creator-release-list">{overview.releases.slice(0, 5).map((release) => <article key={release.id}><div><h3>{release.title}</h3><span>{release.language} · {release.status.replaceAll("_", " ")}</span></div>{release.status === "PUBLISHED" && <Link href={`/tracks/${release.slug}`}>Open recording ↗</Link>}</article>)}</div> : <p className="library-empty">Approved recordings submitted by your account will appear here.</p>}
      </section>
    </main>
  );
}

export default function CreatorDashboardPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing creator studio" />}><CreatorDashboardContent /></Suspense>;
}
