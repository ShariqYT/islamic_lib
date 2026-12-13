import { invoke } from '@tauri-apps/api/core';
import { cancel, isPermissionGranted, requestPermission } from '@tauri-apps/plugin-notification';
import type { Reminder } from './reminders';

// Each of the 20 local reminders has seven reserved IDs. No other app feature uses this range.
const BASE = 173_400_000;
const SLOTS = 20 * 7;
export const reminderNotificationIds = Array.from({ length: SLOTS }, (_, index) => BASE + index);
type Schedule = { id: number; title: string; body: string; schedule: { interval: { interval: { hour: number; minute: number; second: number; weekday?: number }; allowWhileIdle: boolean } } };
export function planAndroidReminders(reminders: Reminder[]): Schedule[] {
  return reminders.slice(0, 20).flatMap((reminder, slot) => {
    if (reminder.enabled === false) return [];
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(reminder.time)) return [];
    const [hour, minute] = reminder.time.split(':').map(Number) as [number, number];
    const days = reminder.days?.length ? [...new Set(reminder.days)] : [null];
    return days.filter((day) => day === null || (Number.isInteger(day) && day >= 0 && day <= 6)).map((day, index) => ({
      id: BASE + slot * 7 + index,
      title: reminder.title,
      body: 'Your IslamicLib reminder',
      schedule: { interval: { interval: { hour, minute, second: 0, ...(day === null ? {} : { weekday: day + 1 }) }, allowWhileIdle: true } },
    }));
  });
}
export async function enableAndroidReminders() {
  if (!(await isPermissionGranted()) && (await requestPermission()) !== 'granted') throw new Error('Notification permission was not granted.');
}
/** Call in sequence. Cancel only our reserved IDs, never other notifications. */
export async function syncAndroidReminders(reminders: Reminder[]) {
  await cancel(reminderNotificationIds);
  const notifications = planAndroidReminders(reminders);
  // Plugin 2.6 stores sourceJson for reboot restoration but does not populate it itself.
  const persisted = notifications.map((notification) => ({ ...notification, sourceJson: JSON.stringify({ ...notification, sourceJson: JSON.stringify(notification) }) }));
  if (persisted.length) await invoke('plugin:notification|batch', { notifications: persisted });
}
