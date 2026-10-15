import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { listAdminUsers } from "@/lib/admin/users/service";
import { UserManager } from "@/app/admin/users/user-manager";

export const metadata = { title: "User management", robots: { index: false, follow: false } };

async function AdminUsersContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fusers");
  if (!hasPermission(session.user.role, "users:manage")) redirect("/library");

  const initialPage = await listAdminUsers({ page: 1, limit: 25, status: "ALL" });
  return (
    <main className="subpage page-width admin-submissions-page">
      <div className="section-kicker"><span>ADMINISTRATION</span><span className="kicker-line" /> USER MANAGEMENT</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Account access</p>
        <h1>Manage access<br /><em>with care.</em></h1>
        <p className="subpage-lede">Search active accounts, suspend or restore access, and review role assignments. Changes revoke the selected account’s existing sessions.</p>
      </div>
      <nav className="admin-catalog-links" aria-label="Other administration areas">
        <Link className="text-link dark-link" href="/admin/submissions">Submission review →</Link>
        <Link className="text-link dark-link" href="/admin/catalog">Catalog management →</Link>
        <Link className="text-link dark-link" href="/admin/copyright">Copyright reports →</Link>
        <Link className="text-link dark-link" href="/admin/creators">Creator profiles →</Link>
        {hasPermission(session.user.role, "audit:read") && <Link className="text-link dark-link" href="/admin/audit-logs">Audit log →</Link>}
      </nav>
      <UserManager
        initialPage={initialPage}
        actorId={session.user.id}
        actorRole={session.user.role}
        canManageRoles={hasPermission(session.user.role, "users:manage-roles")}
      />
    </main>
  );
}

function AdminUsersLoading() {
  return <PageLoading variant="workspace" label="Preparing your workspace" />;
}

export const instant = false;

export default function AdminUsersPage() {
  return <Suspense fallback={<AdminUsersLoading />}><AdminUsersContent /></Suspense>;
}
