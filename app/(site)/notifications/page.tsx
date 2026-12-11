import { PageLoading } from "@/app/ui/page-loading";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, Settings2 } from "lucide-react";
import { auth } from "@/auth";
import { NotificationList, type NotificationItem } from "@/app/(site)/notifications/notification-list";
import { listNotifications } from "@/lib/notifications/service";
import { requestTimestamp } from "@/lib/request-time";
import { parsePageParam } from "@/lib/ui/page-window";

export const metadata = { title: "Notifications", robots: { index: false, follow: false } };

const pageSize = 25;

type Props = { searchParams: Promise<{ page?: string | string[]; filter?: string | string[] }> };

async function NotificationsContent({ searchParams }: Props) {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login?callbackUrl=%2Fnotifications");
  const params = await searchParams;
  const filter = (Array.isArray(params.filter) ? params.filter[0] : params.filter) === "unread" ? "unread" : "all";
  const page = parsePageParam(params.page);
  const result = await listNotifications(session.user.id, page, pageSize, { unreadOnly: filter === "unread" });
  const items: NotificationItem[] = result.items.map((item) => ({
    _id: item._id,
    kind: item.kind,
    title: item.title,
    body: item.body,
    actionPath: item.actionPath,
    readAt: item.readAt ? new Date(item.readAt).toISOString() : null,
    createdAt: new Date(item.createdAt).toISOString(),
  }));

  return (
    <main className="subpage page-width notifications-page">
      <header className="ui-page-header">
        <div className="ui-page-header-copy">
          <p className="ui-page-eyebrow"><Bell size={14} aria-hidden="true" /> Your space · private to you</p>
          <h1 className="ui-page-title">Notifications</h1>
          <p className="ui-page-description">
            {result.unread > 0 ? <><strong className="notification-unread-count">{result.unread} unread</strong> · </> : null}
            Submission, review, and account updates — kept in one place and visible only to you.
          </p>
        </div>
        <div className="ui-page-actions">
          <Link className="ui-btn ui-btn-ghost" href="/settings"><Settings2 size={16} aria-hidden="true" /> Account settings</Link>
        </div>
      </header>
      <NotificationList key={`${filter}-${result.page}-${result.unread}-${items.map((item) => `${item._id}:${item.readAt ?? ""}`).join(",")}`} initialItems={items} initialUnread={result.unread} allCount={result.all} filter={filter} page={result.page} pages={result.pages} total={result.total} serverNow={requestTimestamp()} />
    </main>
  );
}

function NotificationsLoading() {
  return <PageLoading variant="workspace" label="Preparing your workspace" />;
}

export const instant = false;

export default function NotificationsPage(props: Props) {
  return <Suspense fallback={<NotificationsLoading />}><NotificationsContent {...props} /></Suspense>;
}
