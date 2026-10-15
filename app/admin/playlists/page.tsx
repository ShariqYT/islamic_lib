import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { listAdminPlaylists } from "@/lib/admin/playlists";
import { AdminPlaylistManager } from "@/app/admin/playlists/playlist-manager";

export const metadata = { title: "Playlist moderation", robots: { index: false, follow: false } };
type Visibility = "ALL" | "PUBLIC" | "UNLISTED" | "PRIVATE";
type Props = { searchParams: Promise<{ visibility?: string | string[]; q?: string | string[] }> };
const one = (value?: string | string[]) => Array.isArray(value) ? "" : value ?? "";

export const instant = false;

async function AdminPlaylistsContent({ searchParams }: Props) {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fplaylists");
  if (!hasPermission(session.user.role, "catalog:manage")) redirect("/library");
  const query = await searchParams;
  const rawVisibility = one(query.visibility);
  const visibility: Visibility = ["PUBLIC", "UNLISTED", "PRIVATE"].includes(rawVisibility) ? rawVisibility as Visibility : "ALL";
  const q = one(query.q).trim().slice(0, 120);
  const initialPage = await listAdminPlaylists({ page: 1, limit: 25, visibility, ...(q ? { query: q } : {}) });
  return (
    <main className="subpage page-width admin-submissions-page">
      <div className="section-kicker"><span>ADMINISTRATION</span><span className="kicker-line" /> PLAYLIST MODERATION</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Community sharing</p><h1>Keep shared lists<br /><em>in good order.</em></h1><p className="subpage-lede">Search community playlists and temporarily hide a list that violates service rules. Hidden playlists are removed from public and unlisted views, and owners cannot make them shareable until moderation restores them.</p></div>
      <nav className="admin-catalog-links" aria-label="Other administration areas"><Link href="/admin">Dashboard →</Link><Link href="/admin/catalog">Catalog management →</Link><Link href="/admin/audit-logs">Audit log →</Link></nav>
      <AdminPlaylistManager initialPage={initialPage} initialVisibility={visibility} initialQuery={q} />
    </main>
  );
}

export default function AdminPlaylistsPage(props: Props) {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing playlist moderation" />}><AdminPlaylistsContent {...props} /></Suspense>;
}
