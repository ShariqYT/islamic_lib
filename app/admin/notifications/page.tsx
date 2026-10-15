import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getAdminNotificationOverview } from "@/lib/admin/notifications";

export const metadata = { title: "Notification delivery", robots: { index: false, follow: false } };

export const instant = false;

async function AdminNotificationsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fnotifications");
  if (!hasPermission(session.user.role, "users:manage")) redirect("/library");
  const overview = await getAdminNotificationOverview();
  return (
    <main className="subpage page-width admin-submissions-page">
      <div className="section-kicker"><span>ADMINISTRATION</span><span className="kicker-line" /> DELIVERY STATUS</div>
      <div className="subpage-heading"><p className="eyebrow"><span className="eyebrow-dot" /> Delivery totals · no recipients shown</p><h1>Messages, kept<br /><em>accountable.</em></h1><p className="subpage-lede">Check aggregate in-app notification email and claimant-email queue states. This page does not display recipient addresses or message content.</p></div>
      <section className="admin-delivery-grid" aria-label="Notification email status">
        <article><h2>Account notifications</h2><p>Verification, security, and submission updates sent to account holders.</p><dl>{Object.entries(overview.notifications).map(([state, count]) => <div key={state}><dt>{state.replaceAll("_", " ")}</dt><dd>{count}</dd></div>)}</dl></article>
        <article><h2>Rights report email</h2><p>Receipt and decision messages for copyright report claimants.</p><dl>{Object.entries(overview.copyrightEmails).map(([state, count]) => <div key={state}><dt>{state.replaceAll("_", " ")}</dt><dd>{count}</dd></div>)}</dl></article>
      </section>
      <nav className="admin-catalog-links" aria-label="Notification queue controls"><Link href="/admin/submissions">Submission queue and retry controls →</Link><Link href="/admin/copyright">Rights reports and retry controls →</Link></nav>
      <p className="settings-back">Retry controls are available only in the related review queues and can send real email when SMTP is configured.</p>
    </main>
  );
}

export default function AdminNotificationsPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing delivery status" />}><AdminNotificationsContent /></Suspense>;
}
