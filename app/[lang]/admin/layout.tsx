import type { ReactNode } from "react";
import { Suspense } from "react";
import { WorkspaceShell } from "@/app/ui/workspace-shell";
import { AdminSidebar, AdminSidebarFallback } from "@/app/[lang]/admin/admin-sidebar";
import { AdminNavigationRefresh } from "@/app/[lang]/admin/admin-sidebar-nav";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    // The administration area stays in English and left-to-right whatever the interface language.
    <div lang="en" dir="ltr" className="admin-locale-root">
      <Suspense fallback={null}><AdminNavigationRefresh /></Suspense>
      <WorkspaceShell kind="admin" sidebar={<Suspense fallback={<AdminSidebarFallback />}><AdminSidebar /></Suspense>}>
        {children}
      </WorkspaceShell>
    </div>
  );
}
