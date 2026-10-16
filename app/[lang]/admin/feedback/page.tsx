import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpen, Disc3, MessageSquareWarning } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { listFeedback } from "@/lib/feedback/service";
import { AdminPageHeader } from "@/app/[lang]/admin/admin-ui";
import { FeedbackQueue } from "@/app/[lang]/admin/feedback/feedback-queue";

export const metadata = { title: "Feedback & corrections", robots: { index: false, follow: false } };

async function FeedbackContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Ffeedback");
  const role = session.user.role;
  if (!hasPermission(role, "submission:review") && !hasPermission(role, "catalog:manage")) redirect("/library");
  const initial = await listFeedback({ status: "OPEN", page: 1, limit: 10 });

  return (
    <main className="admin-page">
      <AdminPageHeader
        eyebrow="Accuracy review"
        icon={<MessageSquareWarning size={14} aria-hidden="true" />}
        title="Feedback & corrections"
        description="Listener reports about Qur'an text, translations, tafsir, nasheed lyrics, audio and the site. Verify each one against a reliable source before correcting it; signed-in reporters are notified when you resolve or dismiss their report."
        actions={<>
          <Link className="ui-btn ui-btn-secondary" href="/quran"><BookOpen size={15} aria-hidden="true" /> Qur&apos;an reader</Link>
          {hasPermission(role, "catalog:manage") ? <Link className="ui-btn ui-btn-secondary" href="/admin/catalog"><Disc3 size={15} aria-hidden="true" /> Catalog</Link> : null}
        </>}
      />
      <dl className="admin-stat-strip" aria-label="Feedback totals">
        <div><dt>New</dt><dd data-tone={initial.counts.OPEN ? "warning" : undefined}>{initial.counts.OPEN}</dd></div>
        <div><dt>In review</dt><dd>{initial.counts.IN_REVIEW}</dd></div>
        <div><dt>Corrected</dt><dd data-tone={initial.counts.RESOLVED ? "success" : undefined}>{initial.counts.RESOLVED}</dd></div>
        <div><dt>Dismissed</dt><dd>{initial.counts.DISMISSED}</dd></div>
      </dl>
      <FeedbackQueue initial={initial} canEditCatalog={hasPermission(role, "catalog:manage")} />
    </main>
  );
}

export default function AdminFeedbackPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Loading feedback" />}><FeedbackContent /></Suspense>;
}
