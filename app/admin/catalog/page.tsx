import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { CatalogManager } from "@/app/admin/catalog/catalog-manager";

export const metadata = { title: "Catalog management", robots: { index: false, follow: false } };

type PageProps = { searchParams: Promise<{ entity?: string | string[] }> };

async function CatalogManagerContent({ searchParams }: PageProps) {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fcatalog");
  if (!hasPermission(session.user.role, "catalog:manage")) redirect("/library");
  const query = await searchParams;
  const entity = Array.isArray(query.entity) ? "tracks" : query.entity;
  const initialEntity = entity === "artists" || entity === "albums" || entity === "tracks" ? entity : "tracks";

  return (
    <main className="subpage page-width admin-submissions-page">
      <div className="section-kicker"><span>ADMINISTRATION</span><span className="kicker-line" /> CATALOG MANAGEMENT</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Published collection</p>
        <h1>Keep the catalog<br /><em>clear and accurate.</em></h1>
        <p className="subpage-lede">Refine titles, credits, artist links, lyrics, translations, and catalog visibility across reviewed recordings. Create artist and album records here, while protected rights declarations and takedowns stay in their review workflows.</p>
      </div>
      <nav className="admin-catalog-links" aria-label="Other review queues">
        <Link className="text-link dark-link" href="/admin/submissions">Submission review →</Link>
        <Link className="text-link dark-link" href="/admin/copyright">Copyright reports →</Link>
        {hasPermission(session.user.role, "users:manage") && <Link className="text-link dark-link" href="/admin/users">User management →</Link>}
      </nav>
      <CatalogManager initialEntity={initialEntity} />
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
