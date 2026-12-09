import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Disc3, FileCheck, ListMusic } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { connectToDatabase } from "@/lib/db/connect";
import { AlbumModel } from "@/models/album";
import { ArtistModel } from "@/models/artist";
import { TrackModel } from "@/models/track";
import { CatalogManager } from "@/app/(site)/admin/catalog/catalog-manager";
import { AdminPageHeader, formatCount } from "@/app/(site)/admin/admin-ui";

export const metadata = { title: "Catalog management", robots: { index: false, follow: false } };

type PageProps = { searchParams: Promise<{ entity?: string | string[]; q?: string | string[] }> };

async function CatalogManagerContent({ searchParams }: PageProps) {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fcatalog");
  if (!hasPermission(session.user.role, "catalog:manage")) redirect("/library");
  const query = await searchParams;
  const entity = Array.isArray(query.entity) ? "tracks" : query.entity;
  const initialEntity = entity === "artists" || entity === "albums" || entity === "tracks" ? entity : "tracks";
  const initialQuery = typeof query.q === "string" ? query.q.trim().slice(0, 120) : "";
  await connectToDatabase();
  const [tracks, publishedTracks, drafts, artists, albums] = await Promise.all([
    TrackModel.countDocuments({}),
    TrackModel.countDocuments({ status: "PUBLISHED" }),
    Promise.all([TrackModel.countDocuments({ status: "DRAFT" }), ArtistModel.countDocuments({ status: "DRAFT" }), AlbumModel.countDocuments({ status: "DRAFT" })]).then((counts) => counts.reduce((total, count) => total + count, 0)),
    ArtistModel.countDocuments({ status: "PUBLISHED" }),
    AlbumModel.countDocuments({ status: "PUBLISHED" }),
  ]);

  return (
    <main className="admin-page">
      <AdminPageHeader
        eyebrow="Library"
        icon={<Disc3 size={14} aria-hidden="true" />}
        title="Catalog management"
        description="Edit every detail of reviewed recordings — titles, credits, artist links, lyrics, translations, cover art, audio, offline access, and visibility. Deleting a recording also deletes its files from storage."
        actions={<>
          <Link className="ui-btn" href="/admin/catalog/bulk-upload">Bulk upload</Link>
          {hasPermission(session.user.role, "submission:review") ? <Link className="ui-btn ui-btn-secondary" href="/admin/submissions"><FileCheck size={15} aria-hidden="true" /> Submissions</Link> : null}
          <Link className="ui-btn ui-btn-secondary" href="/admin/playlists"><ListMusic size={15} aria-hidden="true" /> Playlists</Link>
        </>}
      />
      <dl className="admin-stat-strip" aria-label="Catalog totals">
        <div><dt>All tracks</dt><dd>{formatCount(tracks)}</dd></div>
        <div><dt>Published tracks</dt><dd data-tone="success">{formatCount(publishedTracks)}</dd></div>
        <div><dt>Published artists</dt><dd>{formatCount(artists)}</dd></div>
        <div><dt>Published albums</dt><dd>{formatCount(albums)}</dd></div>
        <div><dt>Drafts</dt><dd data-tone={drafts ? "warning" : undefined}>{formatCount(drafts)}</dd></div>
      </dl>
      <CatalogManager initialEntity={initialEntity} initialQuery={initialQuery} />
    </main>
  );
}

function CatalogManagerLoading() {
  return <PageLoading variant="workspace" label="Preparing your workspace" />;
}

export const instant = false;

export default function AdminCatalogPage(props: PageProps) {
  return <Suspense fallback={<CatalogManagerLoading />}><CatalogManagerContent {...props} /></Suspense>;
}
