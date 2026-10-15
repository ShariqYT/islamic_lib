import type { ReactNode } from "react";
import { WorkspaceShell } from "@/app/ui/workspace-shell";

export default function Layout({ children }: { children: ReactNode }) {
  return <WorkspaceShell kind="listener">{children}</WorkspaceShell>;
}
