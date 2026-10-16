"use client";
import { Switch, Toggle } from "@/app/ui/toggle";


import Link from "next/link";
import { useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { BellPlus, BellRing, CalendarPlus, LoaderCircle, LogIn, MoreHorizontal, Pencil, Plus, Trash2, X } from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { reminderKindMeta, reminderKinds, reminderPresets, type ReminderKind } from "@/lib/reminders/kinds";
import { buildCalendar, describeCountdown, describeDays, formatTime, nextOccurrence, weekdayShort } from "@/lib/reminders/schedule";
import type { ReminderView } from "@/lib/reminders/service";
import { SelectField } from "@/app/ui/select";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useNow } from "@/app/ui/use-now";
import { showToast } from "@/app/ui/toast-viewport";
import { confirmAction } from "@/app/ui/confirm-dialog";
import { announceRemindersChanged, requestAlertPermission, useAlertPermission } from "@/app/[lang]/reminders/reminder-alerts";

type Draft = { title: string; kind: ReminderKind; time: string; days: number[]; note: string; enabled: boolean };
const emptyDraft: Draft = { title: "", kind: "QURAN", time: "21:00", days: [], note: "", enabled: true };

async function send(path: string, method: string, body?: unknown) {
  const response = await fetch(path, { method, headers: body ? { "Content-Type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined });
  const result = await response.json().catch(() => ({})) as { item?: ReminderView; error?: string };
  if (!response.ok) throw new Error(result.error ?? "Something went wrong. Please try again.");
  return result;
}

function downloadCalendar(reminders: ReminderView[], fileName: string) {
  const origin = window.location.origin;
  const calendar = buildCalendar(reminders.map((reminder) => ({ ...reminder, note: reminder.note ?? undefined, url: `${origin}${reminderKindMeta[reminder.kind].href}` })), new Date());
  const url = URL.createObjectURL(new Blob([calendar], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5_000);
}

export function ReminderManager({ initialItems, signedIn, serverNow }: { initialItems: ReminderView[]; signedIn: boolean; serverNow: number }) {
  const hydrated = useHydrated();
  const now = useNow(serverNow);
  const permission = useAlertPermission();
  const [items, setItems] = useState(initialItems);
  const [editing, setEditing] = useState<ReminderView | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);

  if (!signedIn) {
    return (
      <div className="reminder-guest">
        <span className="reminder-guest-icon" aria-hidden="true"><BellRing size={22} /></span>
        <div>
          <h3>Sign in to keep reminders</h3>
          <p>Reminders are saved to your account, so they follow you to every device. Prayer times and the dhikr counter work without an account.</p>
        </div>
        <Link className="ui-btn" href="/login?callbackUrl=%2Freminders"><LogIn size={16} aria-hidden="true" /> Sign in</Link>
      </div>
    );
  }

  function openNew(preset?: Partial<Draft>) {
    setEditing(null);
    setDraft({ ...emptyDraft, ...preset });
    setDialogOpen(true);
  }

  function openEdit(reminder: ReminderView) {
    setEditing(reminder);
    setDraft({ title: reminder.title, kind: reminder.kind, time: reminder.time, days: reminder.days, note: reminder.note ?? "", enabled: reminder.enabled });
    setDialogOpen(true);
  }

  async function maybeAskPermission() {
    if (permission !== "default") return;
    const result = await requestAlertPermission();
    if (result === "denied") showToast("Notifications are blocked", "warning", { description: "Reminders will still appear inside IslamicLib while it's open." });
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = { ...draft, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
      const { item } = editing ? await send(`/api/reminders/${editing.id}`, "PATCH", payload) : await send("/api/reminders", "POST", payload);
      if (!item) throw new Error("The reminder could not be saved.");
      setItems((current) => (editing ? current.map((entry) => entry.id === item.id ? item : entry) : [...current, item]).sort((left, right) => left.time.localeCompare(right.time)));
      setDialogOpen(false);
      announceRemindersChanged();
      showToast(editing ? "Reminder updated" : "Reminder added", "success", { description: `${item.title} · ${formatTime(item.time)} · ${describeDays(item.days)}` });
      if (!editing) void maybeAskPermission();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "The reminder could not be saved.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function addPreset(preset: (typeof reminderPresets)[number]) {
    setPendingId(preset.title);
    try {
      const { item } = await send("/api/reminders", "POST", { ...preset, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      if (item) setItems((current) => [...current, item].sort((left, right) => left.time.localeCompare(right.time)));
      announceRemindersChanged();
      showToast("Reminder added", "success", { description: `${preset.title} · ${formatTime(preset.time)}` });
      void maybeAskPermission();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "The reminder could not be saved.", "error");
    } finally {
      setPendingId(null);
    }
  }

  async function toggle(reminder: ReminderView) {
    setPendingId(reminder.id);
    try {
      const { item } = await send(`/api/reminders/${reminder.id}`, "PATCH", { enabled: !reminder.enabled });
      if (item) setItems((current) => current.map((entry) => entry.id === item.id ? item : entry));
      announceRemindersChanged();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "The reminder could not be updated.", "error");
    } finally {
      setPendingId(null);
    }
  }

  async function remove(reminder: ReminderView) {
    const confirmed = await confirmAction({ title: `Delete “${reminder.title}”?`, description: "The reminder stops ringing on every device. Calendar copies you downloaded stay in your calendar.", confirmLabel: "Delete reminder", tone: "danger" });
    if (!confirmed) return;
    setPendingId(reminder.id);
    try {
      await send(`/api/reminders/${reminder.id}`, "DELETE");
      setItems((current) => current.filter((entry) => entry.id !== reminder.id));
      announceRemindersChanged();
      showToast("Reminder deleted", "success", { description: reminder.title });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "The reminder could not be deleted.", "error");
    } finally {
      setPendingId(null);
    }
  }

  const unusedPresets = reminderPresets.filter((preset) => !items.some((item) => item.title === preset.title));
  const current = new Date(now);

  return (
    <div className="reminder-manager">
      <div className="reminder-toolbar">
        <button className="ui-btn" type="button" onClick={() => openNew()}><Plus size={16} aria-hidden="true" /> New reminder</button>
        {items.some((item) => item.enabled) ? <button className="ui-btn ui-btn-secondary" type="button" onClick={() => downloadCalendar(items, "nasheedlibrary-reminders.ics")}><CalendarPlus size={16} aria-hidden="true" /> Add all to calendar</button> : null}
      </div>

      {hydrated && permission !== "granted" ? (
        <div className="reminder-permission" data-state={permission}>
          <BellRing size={17} aria-hidden="true" />
          <p>
            {permission === "denied" ? "Notifications are blocked for this site, so reminders appear inside IslamicLib while it's open. Allow notifications in your browser settings to get system alerts."
              : permission === "unsupported" ? "This browser can't show system notifications. Reminders appear inside IslamicLib while it's open — add them to your calendar for alerts anywhere."
                : "Turn on notifications to get reminders even when IslamicLib is in another tab."}
          </p>
          {permission === "default" ? <button className="ui-btn ui-btn-sm" type="button" onClick={() => void requestAlertPermission()}>Turn on</button> : null}
        </div>
      ) : null}

      {items.length ? (
        <ul className="reminder-list">
          {items.map((reminder) => {
            const next = hydrated ? nextOccurrence(reminder, current) : null;
            const meta = reminderKindMeta[reminder.kind];
            return (
              <li key={reminder.id} className="reminder-item" data-enabled={reminder.enabled ? "true" : "false"}>
                <div className="reminder-time">
                  <strong>{formatTime(reminder.time)}</strong>
                  <small>{describeDays(reminder.days)}</small>
                </div>
                <div className="reminder-copy">
                  <span className="reminder-kind" data-kind={reminder.kind.toLowerCase()}>{meta.label}</span>
                  <h3>{reminder.title}</h3>
                  {reminder.note ? <p>{reminder.note}</p> : null}
                  <small className="reminder-next">{reminder.enabled ? next ? `Next ${describeCountdown(next, current)}` : "\u00a0" : "Paused"}</small>
                </div>
                <div className="reminder-actions">
                  <Switch className="ui-switch" type="button"  checked={reminder.enabled} aria-label={`${reminder.enabled ? "Pause" : "Resume"} ${reminder.title}`} disabled={pendingId === reminder.id} onClick={() => void toggle(reminder)}>
                    <span className="ui-switch-thumb" />
                  </Switch>
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <button className="ui-icon-btn" type="button" aria-label={`More actions for ${reminder.title}`}><MoreHorizontal size={16} aria-hidden="true" /></button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content className="ui-menu" align="end" sideOffset={6}>
                        <DropdownMenu.Item className="ui-menu-item" onSelect={() => openEdit(reminder)}><Pencil size={15} aria-hidden="true" /> Edit</DropdownMenu.Item>
                        <DropdownMenu.Item className="ui-menu-item" onSelect={() => downloadCalendar([reminder], `${reminder.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "reminder"}.ics`)}><CalendarPlus size={15} aria-hidden="true" /> Add to calendar</DropdownMenu.Item>
                        <DropdownMenu.Separator className="ui-menu-separator" />
                        <DropdownMenu.Item className="ui-menu-item ui-menu-item-danger" onSelect={() => void remove(reminder)}><Trash2 size={15} aria-hidden="true" /> Delete</DropdownMenu.Item>
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="reminder-empty">
          <span className="ui-empty-icon"><BellPlus size={22} aria-hidden="true" /></span>
          <h3>No reminders yet</h3>
          <p>Start with one of these, or make your own.</p>
        </div>
      )}

      {unusedPresets.length ? (
        <div className="reminder-presets">
          <span>Quick add</span>
          <ul>
            {unusedPresets.map((preset) => (
              <li key={preset.title}>
                <button type="button" className="reminder-preset" disabled={pendingId === preset.title} onClick={() => void addPreset(preset)}>
                  {pendingId === preset.title ? <LoaderCircle className="ui-spinner" size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}
                  {preset.title} <small>{formatTime(preset.time)} · {describeDays(preset.days)}</small>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Dialog.Root open={dialogOpen} onOpenChange={setDialogOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="ui-dialog-overlay" />
          <Dialog.Content className="ui-dialog reminder-dialog">
            <Dialog.Close asChild><button className="ui-dialog-close" type="button" aria-label="Close"><X size={18} aria-hidden="true" /></button></Dialog.Close>
            <span className="ui-dialog-icon" aria-hidden="true"><BellRing size={22} /></span>
            <Dialog.Title className="ui-dialog-title">{editing ? "Edit reminder" : "New reminder"}</Dialog.Title>
            <Dialog.Description className="ui-dialog-description">Reminders ring at this time in whatever time zone you&apos;re in.</Dialog.Description>
            <form className="reminder-form" onSubmit={(event) => void save(event)}>
              <div className="ui-field">
                <label className="ui-label" htmlFor="reminder-title"><span>Name</span></label>
                <input id="reminder-title" className="ui-input" required maxLength={80} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="e.g. Read Surah Al-Mulk" />
              </div>
              <div className="reminder-form-row">
                <div className="ui-field">
                  <label className="ui-label" htmlFor="reminder-kind"><span>Type</span></label>
                  <SelectField id="reminder-kind" value={draft.kind} onValueChange={(value) => setDraft({ ...draft, kind: value as ReminderKind })} options={reminderKinds.map((kind) => ({ value: kind, label: reminderKindMeta[kind].label }))} />
                </div>
                <div className="ui-field">
                  <label className="ui-label" htmlFor="reminder-time"><span>Time</span></label>
                  <input id="reminder-time" className="ui-input" type="time" required value={draft.time} onChange={(event) => setDraft({ ...draft, time: event.target.value })} />
                </div>
              </div>
              <fieldset className="reminder-days">
                <legend className="ui-label"><span>Repeat</span><span className="reminder-days-summary">{describeDays(draft.days)}</span></legend>
                <div className="reminder-day-row">
                  {weekdayShort.map((label, day) => {
                    const selected = draft.days.length === 0 || draft.days.includes(day);
                    return (
                      <Toggle key={label} type="button" className="reminder-day" pressed={selected} onClick={() => {
                        const base = draft.days.length === 0 ? [0, 1, 2, 3, 4, 5, 6] : draft.days;
                        const nextDays = base.includes(day) ? base.filter((value) => value !== day) : [...base, day].sort();
                        if (!nextDays.length) return;
                        setDraft({ ...draft, days: nextDays.length === 7 ? [] : nextDays });
                      }}>{label.slice(0, 2)}</Toggle>
                    );
                  })}
                </div>
                <div className="reminder-day-shortcuts">
                  <button type="button" onClick={() => setDraft({ ...draft, days: [] })}>Every day</button>
                  <button type="button" onClick={() => setDraft({ ...draft, days: [1, 2, 3, 4, 5] })}>Weekdays</button>
                  <button type="button" onClick={() => setDraft({ ...draft, days: [5] })}>Fridays</button>
                </div>
              </fieldset>
              <div className="ui-field">
                <label className="ui-label" htmlFor="reminder-note"><span>Note</span><small>Optional</small></label>
                <textarea id="reminder-note" className="ui-input" rows={2} maxLength={240} value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} placeholder="A line to read when it rings" />
              </div>
              <div className="ui-dialog-actions">
                <Dialog.Close asChild><button className="ui-btn ui-btn-ghost" type="button">Cancel</button></Dialog.Close>
                <button className="ui-btn" type="submit" disabled={saving}>{saving ? <LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> : null} {editing ? "Save changes" : "Add reminder"}</button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
