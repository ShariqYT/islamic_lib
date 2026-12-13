import { useEffect, useState } from 'react';
import { reminderPresets } from '../../desktop/src/services/worship';

export type Reminder = { id: string; title: string; time: string; days?: number[]; enabled?: boolean };
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function validDays(days: unknown): days is number[] { return Array.isArray(days) && days.length <= 7 && days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6); }
const KEY = 'islamiclib-mobile-reminders-v1';
export function readReminders(): Reminder[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is Reminder => item && typeof item.id === 'string' && item.id.length <= 100 && typeof item.title === 'string' && item.title.trim().length > 0 && item.title.length <= 80 && typeof item.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(item.time) && (item.days === undefined || validDays(item.days)) && (item.enabled === undefined || typeof item.enabled === 'boolean')).slice(0, 20) : [];
  } catch { return []; }
}
export function saveReminders(items: Reminder[]): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(items)); return true; } catch { return false; }
}
export function nextDaily(time: string, from: Date, days: number[] = []): Date | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !Number.isFinite(from.getTime()) || !validDays(days)) return null;
  const [hour, minute] = time.split(':').map(Number);
  for (let offset = 0; offset < 8; offset++) {
    const next = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset, hour, minute, 0, 0);
    if (next.getTime() > from.getTime() && (days.length === 0 || days.includes(next.getDay()))) return next;
  }
  return null;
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
      const upcoming = items.filter((item) => item.enabled !== false).map((item) => ({ item, at: nextDaily(item.time, now, item.days ?? []) })).filter((entry): entry is { item: Reminder; at: Date } => entry.at !== null).sort((a, b) => a.at.getTime() - b.at.getTime());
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
  return { items, error, alert, dismiss: () => setAlert(''), add: (title: string, time: string, days: number[] = []) => { if (items.length < 20 && title.trim() && title.trim().length <= 80 && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) && validDays(days)) update([...items, { id: crypto.randomUUID(), title: title.trim(), time, days, enabled: true }]); }, toggle: (id: string) => update(items.map((item) => item.id === id ? { ...item, enabled: item.enabled === false } : item)), remove: (id: string) => update(items.filter((item) => item.id !== id)) };
}
export function Reminders({ reminders }: { reminders: ReturnType<typeof useReminders> }) {
  const [title, setTitle] = useState(''); const [time, setTime] = useState('09:00'); const [days, setDays] = useState<number[]>([]);
  return <details><summary>Reminders</summary><p className="footnote">Reminders appear only while this app is open and visible. They are not Android notifications and do not fire when the app is closed.</p><label className="field">Desktop presets<select value="" onChange={(event) => { const preset = reminderPresets[Number(event.target.value)]; if (preset) { setTitle(preset.title); setTime(preset.time); setDays([...preset.days]); } }}><option value="" disabled>Choose a preset</option>{reminderPresets.map((preset, index) => <option value={index} key={preset.title}>{preset.title}</option>)}</select></label><form className="reminder-form" onSubmit={(event) => { event.preventDefault(); if (title.trim() && reminders.items.length < 20) { reminders.add(title, time, days); setTitle(''); } }}><label className="field">Reminder<input required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Reminder title"/></label><label className="field">Time<input required type="time" value={time} onChange={(event) => setTime(event.target.value)}/></label><fieldset className="reminder-days"><legend>Days (none selected means every day)</legend>{weekdays.map((day, index) => <label key={day}><input type="checkbox" checked={days.includes(index)} onChange={(event) => setDays((current) => event.target.checked ? [...current, index].sort() : current.filter((value) => value !== index))}/>{day.slice(0, 3)}</label>)}</fieldset><button className="text-button" disabled={reminders.items.length >= 20}>Add</button></form>{reminders.items.map((item) => <div className="calendar-event" key={item.id}><span>{item.time} · {item.title}<small>{item.days?.length ? item.days.map((day) => weekdays[day]!.slice(0, 3)).join(', ') : 'Every day'} · {item.enabled === false ? 'Off' : 'On'}</small></span><div><button className="text-button" onClick={() => reminders.toggle(item.id)} aria-label={`${item.enabled === false ? 'Enable' : 'Disable'} ${item.title}`}>{item.enabled === false ? 'Enable' : 'Disable'}</button><button className="text-button" onClick={() => reminders.remove(item.id)} aria-label={`Remove ${item.title}`}>Remove</button></div></div>)}{reminders.error && <p role="alert">{reminders.error}</p>}</details>;
}
