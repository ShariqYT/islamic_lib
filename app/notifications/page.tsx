import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { NotificationList } from "@/app/notifications/notification-list";
import { listNotifications } from "@/lib/notifications/service";

export const metadata = { title: "Notifications", robots: { index: false, follow: false } };

async function NotificationsContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fnotifications");
  const result = await listNotifications(session.user.id);

  return (
    <main className="subpage page-width notifications-page">
      <div className="section-kicker"><span>YOUR SPACE</span><span className="kicker-line" /> PRIVATE TO YOU</div>
      <div className="subpage-heading">
        <p className="eyebrow"><span className="eyebrow-dot" /> {result.unread} unread</p>
        <h1>Updates,<br /><em>kept in one place.</em></h1>
        <p className="subpage-lede">Submission and account updates stay private to your account.</p>
        <Link className="text-link dark-link" href="/library">Back to your library <span aria-hidden="true">↗</span></Link>
      </div>
      <NotificationList initialItems={result.items} initialUnread={result.unread} />
    </main>
  );
}

function NotificationsLoading() {
  return <main className="subpage page-width notifications-page" aria-busy="true"><p className="subpage-lede">Loading your notifications…</p></main>;
}

export const instant = false;

export default function NotificationsPage() {
  return <Suspense fallback={<NotificationsLoading />}><NotificationsContent /></Suspense>;
}
