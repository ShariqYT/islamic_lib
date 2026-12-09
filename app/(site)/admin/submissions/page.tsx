import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Disc3, FileCheck, Flag } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getAttentionQueue } from "@/lib/admin/analytics";
import { requestTimestamp } from "@/lib/request-time";
import { ReviewQueue } from "@/app/(site)/admin/submissions/review-queue";
import { AdminPageHeader, formatAge } from "@/app/(site)/admin/admin-ui";

export const metadata = { title: "Submission review", robots: { index: false, follow: false } };

async function AdminSubmissionsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fsubmissions");
  if (!hasPermission(session.user.role, "submission:review")) redirect("/library");
  const role = session.user.role;
  const queue = await getAttentionQueue({ submissions: true, rights: false, creators: false, accounts: false });
  const counts = { PENDING: queue.submissions?.pending ?? 0, IN_REVIEW: queue.submissions?.inReview ?? 0 };
  const oldest = queue.submissions?.oldestPending;

  return (
    <main className="admin-page">
      <AdminPageHeader
        eyebrow="Content review"
        icon={<FileCheck size={14} aria-hidden="true" />}
        title="Submission review"
        description="Listen to each private recording, edit every detail — text, lyrics, cover art and audio — then decide whether it joins the public catalog. Rejected files are deleted from storage, and submitters are notified of every decision."
        actions={<>
          {hasPermission(role, "copyright:review") ? <Link className="ui-btn ui-btn-secondary" href="/admin/copyright"><Flag size={15} aria-hidden="true" /> Rights reports</Link> : null}
          {hasPermission(role, "catalog:manage") ? <Link className="ui-btn ui-btn-secondary" href="/admin/catalog"><Disc3 size={15} aria-hidden="true" /> Catalog</Link> : null}
        </>}
      />
      <dl className="admin-stat-strip" aria-label="Queue totals">
        <div><dt>Waiting for review</dt><dd data-tone={counts.PENDING ? "warning" : undefined}>{counts.PENDING}</dd></div>
        <div><dt>In review</dt><dd>{counts.IN_REVIEW}</dd></div>
        <div><dt>Oldest waiting</dt><dd>{oldest ? formatAge(oldest, requestTimestamp()) : "—"}</dd></div>
      </dl>
      <ReviewQueue reviewerId={session.user.id} canManageCatalog={hasPermission(role, "catalog:manage")} initialCounts={counts} />
    </main>
  );
}

function AdminSubmissionsLoading() {
  return <PageLoading variant="workspace" label="Preparing your workspace" />;
}

export const instant = false;

export default function AdminSubmissionsPage() {
  return <Suspense fallback={<AdminSubmissionsLoading />}><AdminSubmissionsContent /></Suspense>;
}
