import { Bell, ChevronDown } from 'lucide-react';
import { notify } from './feedback';
import { AnimatedNumber } from './animated-number';
import { ChoiceField } from './choice-field';
import { useEffect, useRef, useState } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { enableAndroidReminders, syncAndroidReminders } from './android-reminders';
import { reminderPresets } from '../../desktop/src/services/worship';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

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
  const [androidEnabled, setAndroidEnabled] = useState(() => { try { return localStorage.getItem('islamiclib-android-reminders') === 'true'; } catch { return false; } });
  const [androidError, setAndroidError] = useState('');
  const [androidBusy, setAndroidBusy] = useState(false);
  const operations = useRef<Promise<void>>(Promise.resolve());
  const disabling = useRef(false);
  const androidAvailable = isTauri() && /Android/i.test(navigator.userAgent);
  useEffect(() => {
    if (!androidAvailable || !androidEnabled || disabling.current) return;
    let active = true;
    operations.current = operations.current.catch(() => {}).then(() => syncAndroidReminders(items)).then(() => { if (active) setAndroidError(''); }).catch(() => { if (active) setAndroidError('Could not schedule Android notifications. Retry in reminders settings.'); });
    return () => { active = false; };
  }, [items, androidAvailable, androidEnabled]);
  async function androidNotifications(enabled: boolean) {
    setAndroidBusy(true); setAndroidError('');
    try {
      if (enabled) {
        await enableAndroidReminders();
        await operations.current.catch(() => {});
        await syncAndroidReminders(items);
      } else {
        disabling.current = true;
        await operations.current.catch(() => {});
        await syncAndroidReminders([]);
      }
      localStorage.setItem('islamiclib-android-reminders', String(enabled));
      setAndroidEnabled(enabled);
    } catch { setAndroidError(enabled ? 'Could not enable notifications. Check notification permission and try again.' : 'Could not cancel notifications. Try again.'); }
    finally { disabling.current = false; setAndroidBusy(false); }
  }
  function update(next: Reminder[]) { if (saveReminders(next)) { setItems(next); setError(''); notify('Reminders updated.'); } else { setError('Reminders could not be saved on this device.'); notify('Reminders could not be saved on this device.', 'error'); } }
  useEffect(() => {
    let timer: number | undefined;
    function schedule() {
      window.clearTimeout(timer);
      if (document.visibilityState !== 'visible' || (androidAvailable && androidEnabled)) return;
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
  }, [items, androidAvailable, androidEnabled]);
  return { items, error, alert, androidAvailable, androidEnabled, androidBusy, androidError, androidNotifications, dismiss: () => setAlert(''), add: (title: string, time: string, days: number[] = []) => { if (items.length < 20 && title.trim() && title.trim().length <= 80 && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) && validDays(days)) update([...items, { id: crypto.randomUUID(), title: title.trim(), time, days, enabled: true }]); }, toggle: (id: string) => update(items.map((item) => item.id === id ? { ...item, enabled: item.enabled === false } : item)), remove: (id: string) => update(items.filter((item) => item.id !== id)) };
}
export function Reminders({ reminders }: { reminders: ReturnType<typeof useReminders> }) {
  const language = useMobileLanguage();
  const [title, setTitle] = useState(''); const [time, setTime] = useState('09:00'); const [days, setDays] = useState<number[]>([]);
  return <LocalizedTree language={language}><details><summary><Bell size={19}/><span>Reminders</span><b><AnimatedNumber value={reminders.items.length}/></b><ChevronDown size={17}/></summary><p className="footnote">{reminders.androidEnabled ? "Android notifications are scheduled on this device; battery restrictions may delay them." : "In-app reminders appear only while the app is open and visible."}</p>{reminders.androidAvailable && <><label className="follow-imam"><input type="checkbox" checked={reminders.androidEnabled} disabled={reminders.androidBusy} onChange={(event) => void reminders.androidNotifications(event.target.checked)}/> Android background notifications</label>{reminders.androidError && <p role="alert">{reminders.androidError} <button className="text-button" disabled={reminders.androidBusy} onClick={() => void reminders.androidNotifications(reminders.androidEnabled)}>Retry</button></p>}</>}<ChoiceField label="Quick presets" value="" options={[{ value: "", label: "Choose a preset", disabled: true }, ...reminderPresets.map((preset, index) => ({ value: String(index), label: preset.title }))]} onChange={(value) => { const preset = reminderPresets[Number(value)]; if (preset) { setTitle(preset.title); setTime(preset.time); setDays([...preset.days]); } }}/><form className="reminder-form" onSubmit={(event) => { event.preventDefault(); if (title.trim() && reminders.items.length < 20) { reminders.add(title, time, days); setTitle(''); } }}><label className="field">Reminder<input required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Reminder title"/></label><label className="field">Time<input required type="time" value={time} onChange={(event) => setTime(event.target.value)}/></label><fieldset className="reminder-days"><legend>Days (none selected means every day)</legend>{weekdays.map((day, index) => <label key={day}><input type="checkbox" checked={days.includes(index)} onChange={(event) => setDays((current) => event.target.checked ? [...current, index].sort() : current.filter((value) => value !== index))}/>{day.slice(0, 3)}</label>)}</fieldset><button className="text-button" disabled={reminders.items.length >= 20}>Add</button></form>{reminders.items.map((item) => <div className="calendar-event" key={item.id}><span>{item.time} · {item.title}<small>{item.days?.length ? item.days.map((day) => weekdays[day]!.slice(0, 3)).join(', ') : 'Every day'} · {item.enabled === false ? 'Off' : 'On'}</small></span><div><button className="text-button" onClick={() => reminders.toggle(item.id)} aria-label={`${item.enabled === false ? 'Enable' : 'Disable'} ${item.title}`}>{item.enabled === false ? 'Enable' : 'Disable'}</button><button className="text-button" onClick={() => reminders.remove(item.id)} aria-label={`Remove ${item.title}`}>Remove</button></div></div>)}{reminders.error && <p role="alert">{reminders.error}</p>}</details></LocalizedTree>;
}
