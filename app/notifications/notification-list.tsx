"use client";

import Link from "next/link";
import { useState } from "react";

type NotificationItem = {
  _id: string;
  kind: string;
  title: string;
  body: string;
  actionPath?: string;
  readAt: Date | null;
  createdAt: Date;
};

export function NotificationList({ initialItems, initialUnread }: { initialItems: NotificationItem[]; initialUnread: number }) {
  const [items, setItems] = useState(initialItems);
  const [unread, setUnread] = useState(initialUnread);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function markRead(notificationId?: string) {
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(notificationId ? { notificationId } : { all: true }),
      });
      const result: { updated?: number; error?: string } = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not update notifications.");
      const readAt = new Date();
      setItems((current) => current.map((item) => item.readAt ? item : { ...item, readAt }));
      setUnread((current) => Math.max(0, current - (notificationId ? Math.min(result.updated ?? 0, 1) : (result.updated ?? 0))));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Could not update notifications.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="notification-list" aria-label="Your notifications">
      <div className="notification-list-heading"><h2>Recent updates</h2>
        {unread > 0 && <button className="text-link dark-link" type="button" disabled={pending} onClick={() => void markRead()}>Mark all as read</button>}
      </div>
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      {items.length ? items.map((item) => (
        <article className={`notification-card${item.readAt ? " is-read" : " is-unread"}`} key={item._id}>
          <div className="notification-card-copy">
            <p className="eyebrow">{item.kind.replaceAll("_", " ")} · {new Date(item.createdAt).toLocaleDateString()}</p>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
            {item.actionPath && <Link className="text-link dark-link" href={item.actionPath}>View update <span aria-hidden="true">↗</span></Link>}
          </div>
          {!item.readAt && <button className="notification-read-button" type="button" disabled={pending} onClick={() => void markRead(item._id)}>Mark read</button>}
        </article>
      )) : <div className="catalog-empty"><span className="empty-label">ALL CAUGHT UP</span><h2>No notifications yet.</h2><p>Important submission and account updates will appear here.</p></div>}
    </section>
  );
}
