import type { ReactNode } from "react";
import { Suspense } from "react";
import { WorkspaceShell } from "@/app/ui/workspace-shell";
import { AdminSidebar, AdminSidebarFallback } from "@/app/admin/admin-sidebar";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <WorkspaceShell kind="admin" sidebar={<Suspense fallback={<AdminSidebarFallback />}><AdminSidebar /></Suspense>}>
      {children}
    </WorkspaceShell>
  );
}
