import { connection } from "next/server";
import { auth } from "@/auth";
import { hasAdminAccess, hasPermission } from "@/lib/auth/permissions";
import { adminDashboardScope, getAdminNavCounts } from "@/lib/admin/analytics";
import { AdminSidebarNav, type AdminNavPermissions } from "@/app/[lang]/admin/admin-sidebar-nav";

/** Role-aware administration navigation with live queue counts. Renders nothing for signed-out visitors (for example on /admin/login). */
export async function AdminSidebar() {
  await connection();
  const session = await auth();
  if (!session?.user?.id || !hasAdminAccess(session.user.role)) return null;
  const role = session.user.role;
  const scope = adminDashboardScope(role);
  const counts = await getAdminNavCounts(scope);
  const permissions: AdminNavPermissions = {
    submissions: scope.submissions,
    rights: scope.rights,
    catalog: scope.catalog,
    users: hasPermission(role, "users:manage"),
    audit: scope.audit,
    settings: hasPermission(role, "settings:manage"),
  };
  return <AdminSidebarNav role={role} name={session.user.name || ""} email={session.user.email || ""} image={session.user.image} counts={counts} permissions={permissions} />;
}

export function AdminSidebarFallback() {
  return (
    <aside className="workspace-sidebar admin-sidebar" aria-busy="true">
      <div className="workspace-brand"><span className="ui-skeleton admin-sidebar-skeleton-icon" /><div><strong>Library operations</strong><small>Loading your workspace…</small></div></div>
      <div className="admin-sidebar-skeleton">{Array.from({ length: 7 }, (_, index) => <span className="ui-skeleton" key={index} />)}</div>
    </aside>
  );
}
