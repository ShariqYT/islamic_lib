"use client";

import Link from "next/link";
import { AnimatedNumber } from "@/app/ui/animated-number";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Bell, BellOff, Check, CheckCheck, CircleCheck, CircleX, FileCheck, Inbox, LoaderCircle, Megaphone, PencilLine, ShieldAlert, type LucideIcon } from "lucide-react";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useNow } from "@/app/ui/use-now";
import { showToast } from "@/app/ui/toast-viewport";
import { Pagination } from "@/app/ui/pagination";

export type NotificationItem = {
  _id: string;
  kind: string;
  title: string;
  body: string;
  actionPath?: string;
  readAt: string | null;
  createdAt: string;
};

const kindMeta: Record<string, { label: string; icon: LucideIcon; tone: string }> = {
  SUBMISSION_RECEIVED: { label: "Submission received", icon: Inbox, tone: "info" },
  SUBMISSION_REVIEW: { label: "Review needed", icon: FileCheck, tone: "primary" },
  SUBMISSION_APPROVED: { label: "Approved", icon: CircleCheck, tone: "success" },
  SUBMISSION_REJECTED: { label: "Not approved", icon: CircleX, tone: "danger" },
  CHANGES_REQUESTED: { label: "Changes requested", icon: PencilLine, tone: "warning" },
  SECURITY_ALERT: { label: "Security", icon: ShieldAlert, tone: "danger" },
  SYSTEM: { label: "Announcement", icon: Megaphone, tone: "primary" },
};

function relativeTime(iso: string, now: number) {
  const seconds = Math.round((now - new Date(iso).getTime()) / 1000);
  if (seconds < 45) return "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: days > 300 ? "numeric" : undefined, timeZone: "UTC" }).format(new Date(iso));
}

function groupLabel(iso: string, now: number, timeZone?: string) {
  const key = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  const day = key(new Date(iso));
  if (day === key(new Date(now))) return "Today";
  if (day === key(new Date(now - 86_400_000))) return "Yesterday";
  if (now - new Date(iso).getTime() < 7 * 86_400_000) return "Earlier this week";
  return "Older";
}

export function NotificationList({ initialItems, initialUnread, allCount, filter, page, pages, total, serverNow }: {
  initialItems: NotificationItem[];
  initialUnread: number;
  /** Every notification for the account, for the "All" tab count. */
  allCount: number;
  filter: "all" | "unread";
  page: number;
  pages: number;
  /** Items in the current view (all, or unread only) across every page. */
  total: number;
  serverNow: number;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const now = useNow(serverNow);
  const timeZone = hydrated ? undefined : "UTC";
  const [items, setItems] = useState(initialItems);
  const [unread, setUnread] = useState(initialUnread);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  // Read status updates immediately; the refreshed server result reconciles the current view.
  const groups = items.reduce<Array<{ label: string; items: NotificationItem[] }>>((result, item) => {
    const label = groupLabel(item.createdAt, now, timeZone);
    const group = result.find((entry) => entry.label === label);
    if (group) group.items.push(item);
    else result.push({ label, items: [item] });
    return result;
  }, []);

  async function markRead(notificationId?: string) {
    if (notificationId) setPendingId(notificationId);
    else setMarkingAll(true);
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(notificationId ? { notificationId } : { all: true }),
      });
      const result: { updated?: number; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not update notifications.");
      const readAt = new Date().toISOString();
      setItems((current) => current.map((item) => item.readAt || (notificationId && item._id !== notificationId) ? item : { ...item, readAt }));
      setUnread((current) => notificationId ? Math.max(0, current - Math.min(result.updated ?? 0, 1)) : 0);
      if (!notificationId) showToast("All caught up", "success", { description: "Every notification is marked as read." });
      window.dispatchEvent(new Event("islamiclib:notifications-changed"));
      router.refresh();
    } catch (updateError) {
      showToast(updateError instanceof Error ? updateError.message : "Could not update notifications.", "error");
    } finally {
      setPendingId(null);
      setMarkingAll(false);
    }
  }

  return (
    <section className="notification-center" aria-label="Your notifications">
      <div className="notification-toolbar">
        <nav className="ui-tabs-list" aria-label="Filter notifications">
          <Link className="ui-tab" href="/notifications" aria-current={filter === "all" ? "page" : undefined}>All<span className="ui-tab-count"><AnimatedNumber value={allCount} /></span></Link>
          <Link className="ui-tab" href="/notifications?filter=unread" aria-current={filter === "unread" ? "page" : undefined}>Unread<span className="ui-tab-count"><AnimatedNumber value={unread} /></span></Link>
        </nav>
        <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" disabled={unread === 0 || markingAll} onClick={() => void markRead()}>
          {markingAll ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <CheckCheck size={15} aria-hidden="true" />} Mark all as read
        </button>
      </div>

      {groups.length ? groups.map((group) => (
        <div className="notification-group" key={group.label}>
          <h2 className="notification-group-title">{group.label}</h2>
          <ul className="notification-feed">
            {group.items.map((item) => {
              const meta = kindMeta[item.kind] ?? { label: item.kind.replaceAll("_", " ").toLowerCase(), icon: Bell, tone: "primary" };
              const Icon = meta.icon;
              const isUnread = !item.readAt;
              return (
                <li key={item._id} className="notification-entry" data-unread={isUnread ? "true" : undefined} data-tone={meta.tone}>
                  <span className="notification-entry-icon" aria-hidden="true"><Icon size={19} /></span>
                  <div className="notification-entry-body">
                    <div className="notification-entry-meta">
                      <span className="notification-entry-kind">{meta.label}</span>
                      <span aria-hidden="true">·</span>
                      <time dateTime={item.createdAt} title={new Date(item.createdAt).toUTCString()}>{relativeTime(item.createdAt, now)}</time>
                      {isUnread ? <span className="notification-unread-dot"><span className="visually-hidden">Unread</span></span> : null}
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.body}</p>
                    {item.actionPath ? (
                      <Link className="ui-link notification-entry-action" href={item.actionPath} onClick={() => { if (isUnread) void markRead(item._id); }}>
                        View details <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    ) : null}
                  </div>
                  {isUnread ? (
                    <button className="ui-icon-btn notification-read-toggle" type="button" aria-label={`Mark “${item.title}” as read`} title="Mark as read" disabled={pendingId === item._id} onClick={() => void markRead(item._id)}>
                      {pendingId === item._id ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </div>
      )) : (
        <div className="ui-empty">
          <span className="ui-empty-icon">{filter === "unread" ? <CheckCheck size={24} aria-hidden="true" /> : <BellOff size={24} aria-hidden="true" />}</span>
          <h2>{filter === "unread" ? "You’re all caught up." : "No notifications yet."}</h2>
          <p>{filter === "unread" ? "There are no unread updates right now." : "Important submission and account updates will appear here."}</p>
          {filter === "unread" && allCount > 0 ? <Link className="ui-btn ui-btn-secondary" href="/notifications">Show all notifications</Link> : null}
          {page > 1 && pages > 0 ? <Link className="ui-btn ui-btn-secondary" href={filter === "unread" ? "/notifications?filter=unread" : "/notifications"}>Back to the first page</Link> : null}
        </div>
      )}

      <Pagination href="/notifications" page={page} pages={pages} label="Notifications" params={{ filter: filter === "unread" ? "unread" : undefined }} total={total} noun={filter === "unread" ? ["unread notification", "unread notifications"] : ["notification", "notifications"]} />
    </section>
  );
}
