import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { AlertTriangle, ArrowRight, Bell, CheckCircle2, Flag, Info, Mail, ShieldCheck } from "lucide-react";
import { auth } from "@/auth";
import { hasPermission } from "@/lib/auth/permissions";
import { getAdminNotificationOverview } from "@/lib/admin/notifications";
import { AdminPageHeader, formatCount } from "@/app/(site)/admin/admin-ui";
import { BulkEmailTest } from "@/app/(site)/admin/notifications/bulk-email-test";

export const metadata = { title: "Notification delivery", robots: { index: false, follow: false } };

export const instant = false;

const stateMeta: Record<string, { label: string; color: string; description: string }> = {
  SENT: { label: "Sent", color: "var(--chart-2)", description: "Delivered to the mail server" },
  QUEUED: { label: "Queued", color: "var(--chart-1)", description: "Waiting for the next batch" },
  SENDING: { label: "Sending", color: "var(--chart-5)", description: "Claimed by a running batch" },
  FAILED: { label: "Failed", color: "var(--chart-4)", description: "Gave up after retries" },
  NOT_QUEUED: { label: "In-app only", color: "var(--chart-6)", description: "No email was needed" },
};

function DeliveryCard({ title, description, icon, counts, retryHref, retryLabel }: { title: string; description: string; icon: ReactNode; counts: Record<string, number>; retryHref: string; retryLabel: string }) {
  const entries = Object.entries(counts);
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  const failed = counts.FAILED ?? 0;
  const pending = (counts.QUEUED ?? 0) + (counts.SENDING ?? 0);
  const emailTotal = total - (counts.NOT_QUEUED ?? 0);
  const successRate = emailTotal ? Math.round(((counts.SENT ?? 0) / emailTotal) * 100) : null;
  return (
    <section className="ui-card admin-panel admin-delivery-card" aria-label={title}>
      <header className="admin-panel-header">
        <span className="admin-panel-icon" aria-hidden="true">{icon}</span>
        <div><h2>{title}</h2><p>{description}</p></div>
        <span className="ui-badge ui-badge-dot" data-tone={failed ? "danger" : pending ? "warning" : "success"}>{failed ? "Needs attention" : pending ? `${formatCount(pending)} queued` : "Healthy"}</span>
      </header>
      <div className="admin-delivery-headline">
        <div><strong>{formatCount(total)}</strong><span>messages recorded</span></div>
        <div><strong>{successRate === null ? "—" : `${successRate}%`}</strong><span>email delivery rate</span></div>
        <div><strong data-tone={failed ? "danger" : undefined}>{formatCount(failed)}</strong><span>failed</span></div>
      </div>
      <div className="admin-stacked-bar" role="img" aria-label={entries.map(([state, count]) => `${stateMeta[state]?.label ?? state}: ${count}`).join(", ")}>
        {total ? entries.filter(([, count]) => count > 0).map(([state, count]) => <span key={state} style={{ width: `${(count / total) * 100}%`, background: stateMeta[state]?.color }} title={`${stateMeta[state]?.label ?? state}: ${count}`} />) : <span className="is-empty" />}
      </div>
      <ul className="admin-delivery-legend">
        {entries.map(([state, count]) => (
          <li key={state}>
            <i style={{ background: stateMeta[state]?.color }} aria-hidden="true" />
            <span><strong>{stateMeta[state]?.label ?? state}</strong><small>{stateMeta[state]?.description}</small></span>
            <b>{formatCount(count)}</b>
            <small>{total ? `${Math.round((count / total) * 100)}%` : "0%"}</small>
          </li>
        ))}
      </ul>
      {failed ? <div className="ui-alert" data-tone="danger"><AlertTriangle size={17} aria-hidden="true" /><div><strong>{failed} {failed === 1 ? "message" : "messages"} failed</strong><p>Check the SMTP configuration, then retry from the related queue.</p></div></div> : null}
      <Link className="ui-btn ui-btn-secondary admin-delivery-link" href={retryHref}>{retryLabel} <ArrowRight size={15} aria-hidden="true" /></Link>
    </section>
  );
}

async function AdminNotificationsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/admin/login?callbackUrl=%2Fadmin%2Fnotifications");
  if (!hasPermission(session.user.role, "users:manage")) redirect("/library");
  const overview = await getAdminNotificationOverview();
  const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.SMTP_FROM);
  return (
    <main className="admin-page">
      <AdminPageHeader
        eyebrow="Delivery status"
        icon={<Bell size={14} aria-hidden="true" />}
        title="Email delivery"
        description="Aggregate delivery states for account notifications and rights-report emails. Recipient addresses and message content are never shown here."
      />
      <div className="ui-alert" data-tone={smtpConfigured ? "success" : "warning"}>
        {smtpConfigured ? <CheckCircle2 size={17} aria-hidden="true" /> : <Info size={17} aria-hidden="true" />}
        <div><strong>{smtpConfigured ? "SMTP is configured" : "SMTP is not configured"}</strong><p>{smtpConfigured ? "Queued emails are sent by the scheduled job or when a reviewer processes a batch." : "Emails stay queued until SMTP settings are added. In-app notifications still work."}</p></div>
      </div>
      <div className="admin-delivery-grid-v2">
        <DeliveryCard title="Account notifications" description="Verification, security, and submission updates sent to account holders." icon={<Mail size={17} />} counts={overview.notifications} retryHref="/admin/submissions" retryLabel="Open submission queue to send emails" />
        <DeliveryCard title="Rights report emails" description="Receipt and decision messages for copyright claimants." icon={<Flag size={17} />} counts={overview.copyrightEmails} retryHref="/admin/copyright" retryLabel="Open rights reports to retry" />
      </div>
      <BulkEmailTest />
      <p className="admin-footnote"><ShieldCheck size={14} aria-hidden="true" /> Retry controls live in the related review queues and send real email when SMTP is configured.</p>
    </main>
  );
}

export default function AdminNotificationsPage() {
  return <Suspense fallback={<PageLoading variant="workspace" label="Preparing delivery status" />}><AdminNotificationsContent /></Suspense>;
}
