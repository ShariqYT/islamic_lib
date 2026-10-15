import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getOwnCreatorOverview } from "@/lib/creator/service";

export const metadata = { title: "My releases", alternates: { canonical: "/creator/releases" }, robots: { index: false, follow: false } };

export const instant = false;

async function CreatorReleasesContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fcreator%2Freleases");
  if (!hasPermission(session.user.role, "creator:manage-own")) redirect("/library");
  const overview = await getOwnCreatorOverview(session.user.id);
  return (
    <main className="subpage page-width creator-page">
      <div className="section-kicker"><span>CREATOR STUDIO</span><span className="kicker-line" /> RELEASES</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Submitted from your account</p><h1>Releases and<br /><em>review status.</em></h1><p className="subpage-lede">This list includes catalog recordings attributed to your account. Hidden and taken-down items are shown here for transparency.</p></div>
      <nav className="creator-links" aria-label="Creator studio"><Link href="/creator">Overview</Link><Link href="/creator/releases">My releases</Link><Link href="/creator/analytics">Listening analytics</Link><Link href="/creator/profile">Creator profile</Link></nav>
      {overview.releases.length ? <div className="creator-release-list creator-release-list-large">{overview.releases.map((release) => <article key={release.id}><div><h2>{release.title}</h2><span>{release.language} · {release.status.replaceAll("_", " ")}</span>{release.releaseDate && <time dateTime={new Date(release.releaseDate).toISOString()}>{new Date(release.releaseDate).toLocaleDateString()}</time>}</div>{release.status === "PUBLISHED" && <Link className="text-link dark-link" href={`/tracks/${release.slug}`}>Open recording ↗</Link>}</article>)}</div> : <section className="catalog-empty"><span className="empty-label">NO RELEASES YET</span><h2>Your approved recordings will appear here.</h2><Link href="/upload" className="text-link dark-link">Submit a recording →</Link></section>}
    </main>
  );
}

export default function CreatorReleasesPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing your releases" />}><CreatorReleasesContent /></Suspense>;
}
