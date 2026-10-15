import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { connectToDatabase } from "@/lib/db/connect";
import { AlbumModel } from "@/models/album";
import { ArtistModel } from "@/models/artist";
import { CopyrightReportModel } from "@/models/copyright-report";
import { PlaylistModel } from "@/models/playlist";
import { SubmissionModel } from "@/models/submission";
import { TrackModel } from "@/models/track";
import { UserModel } from "@/models/user";

export const metadata = { title: "Administration", robots: { index: false, follow: false } };

export const instant = false;

async function AdminDashboardContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin");
  const role = session.user.role;
  const isAdmin = hasPermission(role, "catalog:manage") || hasPermission(role, "users:manage");
  const isReviewer = hasPermission(role, "submission:review");
  const isRightsReviewer = hasPermission(role, "copyright:review");
  if (!isAdmin && !isReviewer && !isRightsReviewer) redirect("/library");
  await connectToDatabase();
  const [pendingSubmissions, openReports, publishedTracks, publishedArtists, publishedAlbums, publicPlaylists, activeUsers] = await Promise.all([
    isReviewer ? SubmissionModel.countDocuments({ status: "PENDING" }) : Promise.resolve(null),
    isRightsReviewer ? CopyrightReportModel.countDocuments({ status: "OPEN" }) : Promise.resolve(null),
    isAdmin ? TrackModel.countDocuments({ status: "PUBLISHED" }) : Promise.resolve(null),
    isAdmin ? ArtistModel.countDocuments({ status: "PUBLISHED" }) : Promise.resolve(null),
    isAdmin ? AlbumModel.countDocuments({ status: "PUBLISHED" }) : Promise.resolve(null),
    isAdmin ? PlaylistModel.countDocuments({ visibility: "PUBLIC", $or: [{ moderationStatus: "ACTIVE" }, { moderationStatus: { $exists: false } }] }) : Promise.resolve(null),
    hasPermission(role, "users:manage") ? UserModel.countDocuments({ status: "ACTIVE" }) : Promise.resolve(null),
  ]);
  const metrics = [
    ...(pendingSubmissions === null ? [] : [{ label: "PENDING SUBMISSIONS", value: pendingSubmissions, href: "/admin/submissions" }]),
    ...(openReports === null ? [] : [{ label: "OPEN RIGHTS REPORTS", value: openReports, href: "/admin/copyright" }]),
    ...(publishedTracks === null ? [] : [
      { label: "PUBLIC TRACKS", value: publishedTracks, href: "/admin/catalog?entity=tracks" },
      { label: "PUBLIC ARTISTS", value: publishedArtists ?? 0, href: "/admin/catalog?entity=artists" },
      { label: "PUBLIC ALBUMS", value: publishedAlbums ?? 0, href: "/admin/catalog?entity=albums" },
      { label: "PUBLIC PLAYLISTS", value: publicPlaylists ?? 0, href: "/playlists" },
    ]),
    ...(activeUsers === null ? [] : [{ label: "ACTIVE ACCOUNTS", value: activeUsers, href: "/admin/users" }]),
  ];
  return (
    <main className="subpage page-width admin-submissions-page">
      <div className="section-kicker"><span>ADMINISTRATION</span><span className="kicker-line" /> OPERATIONS</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Role-restricted workspace</p><h1>Care for the<br /><em>library.</em></h1><p className="subpage-lede">Review operational counts and open the areas your account is authorized to manage.</p></div>
      <section className="admin-metric-grid" aria-label="Operational metrics">{metrics.map((metric) => <Link href={metric.href} key={metric.label}><span>{metric.label}</span><strong>{metric.value}</strong><small>Open related area ↗</small></Link>)}</section>
      <nav className="admin-tool-grid" aria-label="Administration areas">
        {hasPermission(role, "submission:review") && <Link href="/admin/submissions"><strong>Submission review</strong><span>Privately preview submissions and record decisions.</span></Link>}
        {hasPermission(role, "copyright:review") && <Link href="/admin/copyright"><strong>Rights reports</strong><span>Review claims and evidence, and document takedowns.</span></Link>}
        {hasPermission(role, "catalog:manage") && <Link href="/admin/catalog"><strong>Catalog management</strong><span>Edit approved artist, album, and track records.</span></Link>}
        {hasPermission(role, "catalog:manage") && <Link href="/admin/playlists"><strong>Playlist moderation</strong><span>Search shared lists and manage public visibility.</span></Link>}
        {(isReviewer || isRightsReviewer || hasPermission(role, "catalog:manage")) && <Link href="/admin/moderation"><strong>Moderation hub</strong><span>Open the queues your account is authorized to review.</span></Link>}
        {hasPermission(role, "users:manage") && <Link href="/admin/users"><strong>User management</strong><span>Manage account status and authorized roles.</span></Link>}
        {hasPermission(role, "users:manage") && <Link href="/admin/creators"><strong>Creator profiles</strong><span>Verify or suspend creator profile submissions.</span></Link>}
        {hasPermission(role, "audit:read") && <Link href="/admin/audit-logs"><strong>Audit log</strong><span>Search recorded security, catalog, and moderation decisions.</span></Link>}
        {hasPermission(role, "users:manage") && <Link href="/admin/notifications"><strong>Notification delivery</strong><span>Review private in-app and email delivery totals.</span></Link>}
        {hasPermission(role, "settings:manage") && <Link href="/admin/settings"><strong>System settings</strong><span>Check which integrations are configured in this deployment.</span></Link>}
      </nav>
    </main>
  );
}

export default function AdminDashboardPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing administration workspace" />}><AdminDashboardContent /></Suspense>;
}
