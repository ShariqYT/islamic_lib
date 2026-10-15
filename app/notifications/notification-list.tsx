"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Bell, BellOff, Check, CheckCheck, CircleCheck, CircleX, FileCheck, Inbox, LoaderCircle, Megaphone, PencilLine, ShieldAlert, type LucideIcon } from "lucide-react";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useNow } from "@/app/ui/use-now";
import { showToast } from "@/app/ui/toast-viewport";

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

export function NotificationList({ initialItems, initialUnread, total, pageSize, serverNow }: {
  initialItems: NotificationItem[];
  initialUnread: number;
  total: number;
  pageSize: number;
  serverNow: number;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const now = useNow(serverNow);
  const timeZone = hydrated ? undefined : "UTC";
  const [items, setItems] = useState(initialItems);
  const [unread, setUnread] = useState(initialUnread);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const visible = filter === "unread" ? items.filter((item) => !item.readAt) : items;
  const groups = visible.reduce<Array<{ label: string; items: NotificationItem[] }>>((result, item) => {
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
      router.refresh();
    } catch (updateError) {
      showToast(updateError instanceof Error ? updateError.message : "Could not update notifications.", "error");
    } finally {
      setPendingId(null);
      setMarkingAll(false);
    }
  }

  async function loadMore() {
    setLoadingMore(true);
    try {
      const response = await fetch(`/api/notifications?page=${page + 1}&limit=${pageSize}`, { cache: "no-store" });
      const result: { items?: NotificationItem[]; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not load more notifications.");
      setItems((current) => [...current, ...(result.items ?? []).filter((item) => !current.some((existing) => existing._id === item._id))]);
      setPage((current) => current + 1);
    } catch (loadError) {
      showToast(loadError instanceof Error ? loadError.message : "Could not load more notifications.", "error");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <section className="notification-center" aria-label="Your notifications">
      <div className="notification-toolbar">
        <div className="ui-tabs-list" role="group" aria-label="Filter notifications">
          <button type="button" className="ui-tab" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All<span className="ui-tab-count">{total}</span></button>
          <button type="button" className="ui-tab" aria-pressed={filter === "unread"} onClick={() => setFilter("unread")}>Unread<span className="ui-tab-count">{unread}</span></button>
        </div>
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
          {filter === "unread" && items.length ? <button className="ui-btn ui-btn-secondary" type="button" onClick={() => setFilter("all")}>Show all notifications</button> : null}
        </div>
      )}

      {items.length < total ? (
        <div className="notification-more">
          <button className="ui-btn ui-btn-secondary" type="button" disabled={loadingMore} onClick={() => void loadMore()}>
            {loadingMore ? <><LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> Loading…</> : "Load older notifications"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
