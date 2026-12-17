import { Suspense } from "react";
import { connection } from "next/server";
import { PageLoading } from "@/app/ui/page-loading";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { redirect } from "next/navigation";
import Link from "next/link";
import { BulkUpload } from "./uploader";

export const metadata = { title: "Admin bulk upload", robots: { index: false, follow: false } };
async function BulkUploadContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fcatalog%2Fbulk-upload");
  if (!hasPermission(session.user.role, "catalog:manage")) redirect("/library");
  return <main className="admin-page"><header className="admin-page-header"><div><p className="ui-page-eyebrow">CATALOG MANAGEMENT</p><h1 className="admin-page-title">Bulk upload recordings</h1><p className="admin-page-description">Review details before publishing directly to the online catalog.</p></div><Link href="/admin/catalog" className="ui-btn ui-btn-secondary">Back to catalog</Link></header><BulkUpload userId={session.user.id} /></main>;
}

export default function AdminBulkUploadPage() {
  return <Suspense fallback={<PageLoading variant="upload" label="Loading bulk upload" />}><BulkUploadContent /></Suspense>;
}
