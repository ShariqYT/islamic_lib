import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileCheck, Flag, Scale } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { connectToDatabase } from "@/lib/db/connect";
import { CopyrightReportModel } from "@/models/copyright-report";
import { CopyrightReportQueue } from "@/app/[lang]/admin/copyright/copyright-report-queue";
import { AdminPageHeader } from "@/app/[lang]/admin/admin-ui";

export const metadata = { title: "Copyright reports", robots: { index: false, follow: false } };

async function CopyrightQueueContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fcopyright");
  if (!hasPermission(session.user.role, "copyright:review")) redirect("/library");
  await connectToDatabase();
  const rows = await CopyrightReportModel.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]);
  const count = (status: string) => Number(rows.find((row) => row._id === status)?.count ?? 0);
  const counts = { OPEN: count("OPEN"), IN_REVIEW: count("IN_REVIEW"), ALL: rows.reduce((total, row) => total + Number(row.count), 0) };

  return (
    <main className="admin-page">
      <AdminPageHeader
        eyebrow="Rights review"
        icon={<Flag size={14} aria-hidden="true" />}
        title="Copyright reports"
        description="Claimant contact details are visible only to copyright reviewers. A recording stays available until a reviewer records a takedown decision."
        actions={<>
          <Link className="ui-btn ui-btn-secondary" href="/copyright"><Scale size={15} aria-hidden="true" /> Public policy</Link>
          {hasPermission(session.user.role, "submission:review") ? <Link className="ui-btn ui-btn-secondary" href="/admin/submissions"><FileCheck size={15} aria-hidden="true" /> Submissions</Link> : null}
        </>}
      />
      <dl className="admin-stat-strip" aria-label="Report totals">
        <div><dt>New reports</dt><dd data-tone={counts.OPEN ? "warning" : undefined}>{counts.OPEN}</dd></div>
        <div><dt>In review</dt><dd>{counts.IN_REVIEW}</dd></div>
        <div><dt>Taken down</dt><dd>{count("TAKEDOWN")}</dd></div>
        <div><dt>Resolved</dt><dd>{count("RESOLVED")}</dd></div>
        <div><dt>Rejected</dt><dd>{count("REJECTED")}</dd></div>
      </dl>
      <CopyrightReportQueue reviewerId={session.user.id} initialCounts={counts} />
    </main>
  );
}

function CopyrightQueueLoading() {
  return <PageLoading variant="workspace" label="Preparing your workspace" />;
}

export const instant = false;

export default function CopyrightQueuePage() {
  return <Suspense fallback={<CopyrightQueueLoading />}><CopyrightQueueContent /></Suspense>;
}
