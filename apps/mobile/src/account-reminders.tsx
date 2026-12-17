import { Bell, ChevronDown } from 'lucide-react';
import { confirmAction, notify } from './feedback';
import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { ChoiceField } from './choice-field';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

type Reminder = { id: string; title: string; time: string; kind: string; enabled: boolean; note?: string | null; days?: number[] };
export function AccountReminders() {
  const [open, setOpen] = useState(false), [items, setItems] = useState<Reminder[]>([]), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [title, setTitle] = useState(''), [time, setTime] = useState('06:00'), [kind, setKind] = useState('DHIKR'), [note, setNote] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!open) return;
    let active = true; setBusy(true); setError('');
    void invoke<{ items: Reminder[] }>('account_reminders', { action: 'list', id: null, data: null }).then((result) => { if (active) { if (!Array.isArray(result.items)) throw Error(); setItems(result.items); } }).catch(() => { if (active) setError('Could not load account reminders.'); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [open, revision]);
  async function action(action: 'create' | 'toggle' | 'delete', id: string | null, data: unknown) {
    setBusy(true); setError('');
    try { await invoke('account_reminders', { action, id, data }); if (action === 'create') { setTitle(''); setNote(''); } setRevision((value) => value + 1); notify('Account reminder updated.'); }
    catch { notify('Could not update account reminders.', 'error'); setError('Could not update account reminders. Check your connection and try again.'); setBusy(false); }
  }
  return <LocalizedTree language={useMobileLanguage()}><section aria-label="Account reminders"><button className="wide-action" onClick={() => setOpen(!open)} aria-expanded={open}><Bell size={18} aria-hidden="true"/><span>Account reminders<small>Manage reminders saved to your IslamicLib account</small></span><ChevronDown className="account-chevron" size={18}/></button>{open && <>
    <p className="footnote">Account reminders sync with the website. To receive Android notifications, configure device reminders separately in Practice.</p>
    <form className="account-reminder-form" onSubmit={(event) => { event.preventDefault(); if (title.trim()) void action('create', null, { title: title.trim(), time, kind, note: note.trim() || undefined, days: [], timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', enabled: true }); }}>
      <label className="field">Reminder title<input required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)}/></label><label className="field">Time<input required type="time" value={time} onChange={(event) => setTime(event.target.value)}/></label>
      <ChoiceField label="Kind" value={kind} options={[{ value: 'DHIKR', label: 'Dhikr' }, { value: 'QURAN', label: 'Qur’an' }, { value: 'DUA', label: 'Du’a' }, { value: 'NASHEED', label: 'Nasheed' }, { value: 'CUSTOM', label: 'Custom' }]} onChange={setKind}/><label className="field">Note (optional)<input maxLength={240} value={note} onChange={(event) => setNote(event.target.value)}/></label><button className="primary" disabled={busy || items.length >= 20}>Save to account</button>
    </form>{busy && <p role="status">Loading reminders…</p>}{error && <p role="alert">{error} <button className="text-button" onClick={() => setRevision((value) => value + 1)}>Retry</button></p>}{!busy && !error && !items.length && <p className="footnote">No account reminders yet.</p>}{items.map((item) => <div className="calendar-event" key={item.id}><span><strong>{item.title}</strong><small>{item.time} · {item.kind}{item.note ? ` · ${item.note}` : ''}</small></span><div><button className="text-button" disabled={busy} onClick={() => void action('toggle', item.id, { enabled: !item.enabled })}>{item.enabled ? 'Disable' : 'Enable'}</button><button className="text-button" disabled={busy} onClick={() => { void confirmAction(`Delete “${item.title}”?`).then((confirmed) => { if (confirmed) void action('delete', item.id, null); }); }}>Remove</button></div></div>)}
  </>}</section></LocalizedTree>;
}
