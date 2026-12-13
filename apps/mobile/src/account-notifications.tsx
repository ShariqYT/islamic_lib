import { useEffect, useState } from 'react';
import { Bell, BellRing, RotateCcw } from 'lucide-react';
import { invoke } from '@tauri-apps/api/core';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

type NotificationItem = { _id: string; kind: string; title: string; body: string; actionPath?: string; readAt: string | null; createdAt: string };
type NotificationResult = { items?: NotificationItem[]; unread?: number };

export function AccountNotifications({ onOpen }: { onOpen: (url: string) => void }) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    void invoke<NotificationResult>('account_notifications', { action: 'list', notificationId: null }).then((result) => {
      if (!active) return;
      setItems(Array.isArray(result.items) ? result.items.slice(0, 50) : []);
      setUnread(Number.isFinite(result.unread) ? Math.max(0, result.unread ?? 0) : 0);
    }).catch(() => { if (active) setError('Notifications could not be loaded. Check your connection and retry.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  async function markRead(id?: string) {
    setBusy(true); setError('');
    try {
      await invoke('account_notifications', { action: id ? 'read' : 'read-all', notificationId: id ?? null });
      const now = new Date().toISOString();
      setItems((current) => current.map((item) => (!id || item._id === id) ? { ...item, readAt: item.readAt ?? now } : item));
      setUnread((current) => id ? Math.max(0, current - (items.some((item) => item._id === id && !item.readAt) ? 1 : 0)) : 0);
    } catch { setError('Could not update notifications. Please retry.'); }
    finally { setBusy(false); }
  }

  return <LocalizedTree language={useMobileLanguage()}><section className="account-notifications" aria-label="Account notifications">
    <div className="section-head"><span><h2>Notifications</h2><small>{unread} unread</small></span><button className="text-button" disabled={busy || unread === 0} onClick={() => void markRead()}><BellRing size={16}/> Mark all read</button></div>
    {loading && <p role="status">Loading notifications…</p>}
    {error && <p role="alert">{error} <button className="text-button" disabled={busy} onClick={() => setAttempt((value) => value + 1)}><RotateCcw size={15}/> Retry</button></p>}
    {!loading && !error && items.length === 0 && <p className="footnote">You’re all caught up. New releases and account activity will appear here.</p>}
    {items.map((item) => <button key={item._id} className={`account-notification${item.readAt ? '' : ' unread'}`} disabled={busy} onClick={() => { if (!item.readAt) void markRead(item._id); if (item.actionPath) { try { const url = new URL(item.actionPath, 'https://islamiclib.vercel.app'); if (url.origin === 'https://islamiclib.vercel.app') onOpen(url.toString()); } catch { /* Invalid notification links are ignored. */ } } }}>
      <Bell size={17}/><span><strong>{item.title}</strong><small>{item.body}</small><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time></span>
    </button>)}
  </section></LocalizedTree>;
}
