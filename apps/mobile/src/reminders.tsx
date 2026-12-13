import { useEffect, useState } from 'react';

export type Reminder = { id: string; title: string; time: string };
const KEY = 'islamiclib-mobile-reminders-v1';
export function readReminders(): Reminder[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is Reminder => item && typeof item.id === 'string' && item.id.length <= 100 && typeof item.title === 'string' && item.title.trim().length > 0 && item.title.length <= 80 && typeof item.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)).slice(0, 20) : [];
  } catch { return []; }
}
export function saveReminders(items: Reminder[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(items)); return true; } catch { return false; }
}
export function nextDaily(time: string, from: Date): Date | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !Number.isFinite(from.getTime())) return null;
  const [hour, minute] = time.split(':').map(Number);
  const next = new Date(from); next.setHours(hour!, minute!, 0, 0);
  if (next.getTime() <= from.getTime()) next.setDate(next.getDate() + 1);
  return next;
}
export function useReminders() {
  const [items, setItems] = useState(readReminders);
  const [error, setError] = useState('');
  const [alert, setAlert] = useState('');
  function update(next: Reminder[]) { if (saveReminders(next)) { setItems(next); setError(''); } else setError('Reminders could not be saved on this device.'); }
  useEffect(() => {
    let timer: number | undefined;
    function schedule() {
      window.clearTimeout(timer);
      if (document.visibilityState !== 'visible') return;
      const now = new Date();
      const upcoming = items.map((item) => ({ item, at: nextDaily(item.time, now) })).filter((entry): entry is { item: Reminder; at: Date } => entry.at !== null).sort((a, b) => a.at.getTime() - b.at.getTime());
      const next = upcoming[0];
      if (!next) return;
      const due = upcoming.filter((entry) => entry.at.getTime() === next.at.getTime());
      timer = window.setTimeout(() => {
        const lateness = Date.now() - next.at.getTime();
        if (document.visibilityState === 'visible' && lateness >= 0 && lateness < 60_000) setAlert(due.map((entry) => entry.item.title).join(' · '));
        schedule();
      }, Math.min(2_147_483_647, Math.max(0, next.at.getTime() - now.getTime())));
    }
    schedule(); document.addEventListener('visibilitychange', schedule);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', schedule); };
  }, [items]);
  return { items, error, alert, dismiss: () => setAlert(''), add: (title: string, time: string) => { if (items.length < 20 && title.trim() && title.trim().length <= 80 && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)) update([...items, { id: crypto.randomUUID(), title: title.trim(), time }]); }, remove: (id: string) => update(items.filter((item) => item.id !== id)) };
}
export function Reminders({ reminders }: { reminders: ReturnType<typeof useReminders> }) {
  const [title, setTitle] = useState(''); const [time, setTime] = useState('09:00');
  return <details><summary>Daily reminders</summary><p className="footnote">Reminders appear only while this app is open and visible. They are not Android notifications and do not fire when the app is closed.</p><form className="reminder-form" onSubmit={(event) => { event.preventDefault(); if (title.trim() && reminders.items.length < 20) { reminders.add(title, time); setTitle(''); } }}><label className="field">Reminder<input required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Reminder title"/></label><label className="field">Time<input required type="time" value={time} onChange={(event) => setTime(event.target.value)}/></label><button className="text-button" disabled={reminders.items.length >= 20}>Add</button></form>{reminders.items.map((item) => <div className="calendar-event" key={item.id}><span>{item.time} · {item.title}</span><button className="text-button" onClick={() => reminders.remove(item.id)} aria-label={`Remove ${item.title}`}>Remove</button></div>)}{reminders.error && <p role="alert">{reminders.error}</p>}</details>;
}
