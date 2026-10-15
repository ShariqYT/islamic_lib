import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getOwnCreatorOverview } from "@/lib/creator/service";

export const metadata = { title: "Creator analytics", alternates: { canonical: "/creator/analytics" }, robots: { index: false, follow: false } };

export const instant = false;

async function CreatorAnalyticsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fcreator%2Fanalytics");
  if (!hasPermission(session.user.role, "creator:manage-own")) redirect("/library");
  const overview = await getOwnCreatorOverview(session.user.id);
  return (
    <main className="subpage page-width creator-page">
      <div className="section-kicker"><span>CREATOR STUDIO</span><span className="kicker-line" /> LISTENING</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Aggregate listening data</p><h1>Hear how your<br /><em>work travels.</em></h1><p className="subpage-lede">Counts include signed-in plays that reach at least 30 seconds or are completed. This early dashboard shows totals rather than listener identities.</p></div>
      <nav className="creator-links" aria-label="Creator studio"><Link href="/creator">Overview</Link><Link href="/creator/releases">My releases</Link><Link href="/creator/analytics">Listening analytics</Link><Link href="/creator/profile">Creator profile</Link></nav>
      <section className="creator-stat-grid creator-analytics-stats"><article><span>QUALIFIED PLAYS · 30 DAYS</span><strong>{overview.analytics.last30DaysPlays}</strong><p>Recorded in the last 30 days</p></article><article><span>QUALIFIED PLAYS · ALL TIME</span><strong>{overview.analytics.allTimePlays}</strong><p>Across recordings attributed to you</p></article><article><span>PUBLISHED RECORDINGS</span><strong>{overview.analytics.publishedReleases}</strong><p>Currently available in the catalog</p></article></section>
      <p className="creator-analytics-note">Listener accounts, precise locations, and per-person listening histories are not shown in creator analytics. <Link href="/privacy">Read the privacy page</Link>.</p>
    </main>
  );
}

export default function CreatorAnalyticsPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing listening analytics" />}><CreatorAnalyticsContent /></Suspense>;
}
