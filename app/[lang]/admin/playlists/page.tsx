import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ExternalLink, History, ListMusic } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { connectToDatabase } from "@/lib/db/connect";
import { listAdminPlaylists } from "@/lib/admin/playlists";
import { PlaylistModel } from "@/models/playlist";
import { AdminPlaylistManager } from "@/app/[lang]/admin/playlists/playlist-manager";
import { AdminPageHeader, formatCount } from "@/app/[lang]/admin/admin-ui";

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
  await connectToDatabase();
  const [initialPage, totals, hidden] = await Promise.all([
    listAdminPlaylists({ page: 1, limit: 25, visibility, ...(q ? { query: q } : {}) }),
    PlaylistModel.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$visibility", count: { $sum: 1 } } }]),
    PlaylistModel.countDocuments({ moderationStatus: "HIDDEN" }),
  ]);
  const count = (key: string) => Number(totals.find((row) => row._id === key)?.count ?? 0);
  return (
    <main className="admin-page">
      <AdminPageHeader
        eyebrow="Community sharing"
        icon={<ListMusic size={14} aria-hidden="true" />}
        title="Playlist moderation"
        description="Search community playlists and hide a shared list that breaks the service rules. Hidden playlists leave public and unlisted views until moderation restores them."
        actions={<>
          <Link className="ui-btn ui-btn-secondary" href="/playlists" target="_blank"><ExternalLink size={15} aria-hidden="true" /> Public playlists</Link>
          {hasPermission(session.user.role, "audit:read") ? <Link className="ui-btn ui-btn-secondary" href="/admin/audit-logs?action=PLAYLIST_MODERATED"><History size={15} aria-hidden="true" /> Moderation history</Link> : null}
        </>}
      />
      <dl className="admin-stat-strip" aria-label="Playlist totals">
        <div><dt>Public</dt><dd>{formatCount(count("PUBLIC"))}</dd></div>
        <div><dt>Unlisted</dt><dd>{formatCount(count("UNLISTED"))}</dd></div>
        <div><dt>Private</dt><dd>{formatCount(count("PRIVATE"))}</dd></div>
        <div><dt>Hidden by moderation</dt><dd data-tone={hidden ? "danger" : undefined}>{formatCount(hidden)}</dd></div>
      </dl>
      <AdminPlaylistManager initialPage={initialPage} initialVisibility={visibility} initialQuery={q} />
    </main>
  );
}

export default function AdminPlaylistsPage(props: Props) {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing playlist moderation" />}><AdminPlaylistsContent {...props} /></Suspense>;
}
