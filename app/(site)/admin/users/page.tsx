import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, History, Users } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getAdminUserSummary, listAdminUsers } from "@/lib/admin/users/service";
import { UserManager } from "@/app/(site)/admin/users/user-manager";
import { AdminPageHeader, formatCount } from "@/app/(site)/admin/admin-ui";

export const metadata = { title: "User management", robots: { index: false, follow: false } };

async function AdminUsersContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fusers");
  if (!hasPermission(session.user.role, "users:manage")) redirect("/library");

  const [initialPage, summary] = await Promise.all([
    listAdminUsers({ page: 1, limit: 25, status: "ALL" }),
    getAdminUserSummary(),
  ]);
  const canManageRoles = hasPermission(session.user.role, "users:manage-roles");
  return (
    <main className="admin-page">
      <AdminPageHeader
        eyebrow="Accounts"
        icon={<Users size={14} aria-hidden="true" />}
        title="User management"
        description={<>Search accounts, suspend or restore access{canManageRoles ? ", and assign roles" : ""}. Every change signs the account out of its existing sessions and is recorded in the audit log.</>}
        actions={<>
          <Link className="ui-btn ui-btn-secondary" href="/admin/creators"><BookOpen size={15} aria-hidden="true" /> Creator profiles</Link>
          {hasPermission(session.user.role, "audit:read") ? <Link className="ui-btn ui-btn-secondary" href="/admin/audit-logs?subjectType=User"><History size={15} aria-hidden="true" /> Account history</Link> : null}
        </>}
      />
      <dl className="admin-stat-strip" aria-label="Account totals">
        <div><dt>Total accounts</dt><dd>{formatCount(summary.total)}</dd></div>
        <div><dt>Active</dt><dd>{formatCount(summary.active)}</dd></div>
        <div><dt>Suspended</dt><dd data-tone={summary.suspended ? "danger" : undefined}>{formatCount(summary.suspended)}</dd></div>
        <div><dt>Creators</dt><dd>{formatCount(summary.creators)}</dd></div>
        <div><dt>Staff</dt><dd>{formatCount(summary.staff)}</dd></div>
      </dl>
      <UserManager
        initialPage={initialPage}
        actorId={session.user.id}
        actorRole={session.user.role}
        canManageRoles={canManageRoles}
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
