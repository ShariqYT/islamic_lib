import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { ReviewQueue } from "@/app/admin/submissions/review-queue";
import Link from "next/link";

export const metadata = { title: "Submission review", robots: { index: false, follow: false } };

async function AdminSubmissionsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fsubmissions");
  if (!hasPermission(session.user.role, "submission:review")) redirect("/library");

  return (
    <main className="subpage page-width admin-submissions-page">
      <div className="section-kicker"><span>ADMINISTRATION</span><span className="kicker-line" /> CONTENT REVIEW</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> Private queue</p>
        <h1>Review with<br /><em>care and context.</em></h1>
        <p className="subpage-lede">Listen to the private recording, correct its metadata and lyrics, then review it before it enters the public catalog.</p>
      </div>
      <div className="admin-queue-link">
        {hasPermission(session.user.role, "catalog:manage") && <Link className="text-link dark-link" href="/admin/catalog">Manage catalog →</Link>}
        {hasPermission(session.user.role, "copyright:review") && <Link className="text-link dark-link" href="/admin/copyright">Open copyright reports →</Link>}
        {hasPermission(session.user.role, "users:manage") && <Link className="text-link dark-link" href="/admin/users">Manage users →</Link>}
      </div>
      <ReviewQueue reviewerId={session.user.id} />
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
