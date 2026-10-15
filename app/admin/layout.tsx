import type { ReactNode } from "react";
import { Suspense } from "react";
import { AdminSessionBar } from "@/app/admin/admin-session-bar";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <>
    <Suspense fallback={null}><AdminSessionBar /></Suspense>
    {children}
  </>;
}
