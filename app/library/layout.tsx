import { PageLoading } from "@/app/ui/page-loading";
import { Suspense, type ReactNode } from "react";
import { WorkspaceShell } from "@/app/ui/workspace-shell";

export default function Layout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<PageLoading variant="workspace" />}><WorkspaceShell kind="listener">{children}</WorkspaceShell></Suspense>;
}
