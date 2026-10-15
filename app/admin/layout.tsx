import { PageLoading } from "@/app/ui/page-loading";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { WorkspaceShell } from "@/app/ui/workspace-shell";
import { AdminSessionBar } from "@/app/admin/admin-session-bar";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<PageLoading variant="workspace" />}><WorkspaceShell kind="admin">
    <Suspense fallback={null}><AdminSessionBar /></Suspense>
    {children}
  </WorkspaceShell></Suspense>;
}
