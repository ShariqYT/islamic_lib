import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { PageLoading } from "@/app/ui/page-loading";
import { BulkUpload } from "@/app/(site)/admin/catalog/bulk-upload/uploader";

export const metadata = { title: "Submit recordings in bulk", robots: { index: false, follow: false } };

async function CreatorBulkContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fcreator%2Fbulk-upload");
  if (!hasPermission(session.user.role, "creator:manage-own")) redirect("/library");
  return <main className="admin-page"><header className="admin-page-header"><div><p className="ui-page-eyebrow">CREATOR STUDIO · PRIVATE REVIEW</p><h1 className="admin-page-title">Submit recordings in bulk</h1><p className="admin-page-description">Each recording is submitted separately for review; none are published automatically. Up to 30 new bulk submissions per hour.</p></div><Link href="/my-submissions" className="ui-btn ui-btn-secondary">View submissions</Link></header><BulkUpload userId={session.user.id} mode="creator" /></main>;
}
export default function CreatorBulkPage() {
  return <Suspense fallback={<PageLoading variant="upload" label="Loading bulk submissions" />}><CreatorBulkContent /></Suspense>;
}
