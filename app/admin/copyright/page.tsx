import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { CopyrightReportQueue } from "@/app/admin/copyright/copyright-report-queue";

export const metadata = { title: "Copyright reports", robots: { index: false, follow: false } };

async function CopyrightQueueContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fcopyright");
  if (!hasPermission(session.user.role, "copyright:review")) redirect("/library");

  return (
    <main className="subpage page-width admin-submissions-page">
      <div className="section-kicker"><span>ADMINISTRATION</span><span className="kicker-line" /> RIGHTS REVIEW</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Private queue</p>
        <h1>Review rights<br /><em>with care.</em></h1>
        <p className="subpage-lede">Claimant contact information is visible only to copyright reviewers. A recording stays available until a reviewer records a takedown decision.</p>
      </div>
      <CopyrightReportQueue reviewerId={session.user.id} />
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
