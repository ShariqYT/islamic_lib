"use client";

import { useContext, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { SessionContext } from "next-auth/react";
import { reminderKindMeta, type ReminderKind } from "@/lib/reminders/kinds";
import { nextOccurrence } from "@/lib/reminders/schedule";
import { showToast } from "@/app/ui/toast-viewport";
import { claimOccurrence, remindersChangedEvent, showSystemAlert } from "@/app/(site)/reminders/reminder-alerts";
import { parsePrayerSettings, readPrayerSnapshot } from "@/app/(site)/reminders/prayer-settings";

type ScheduledReminder = { id: string; title: string; kind: ReminderKind; time: string; days: number[]; note: string | null; enabled: boolean };

const tickMs = 20_000;
/** Reminders more than this late (a sleeping laptop, a closed tab) are skipped rather than rung late. */
const graceMs = 10 * 60_000;

/**
 * Rings reminders while any IslamicLib tab is open: account reminders for signed-in listeners
 * and prayer-time alerts saved on this device. Each occurrence rings once across tabs.
 */
export function ReminderScheduler() {
  const status = useContext(SessionContext)?.status ?? "loading";
  const router = useRouter();
  const remindersRef = useRef<ScheduledReminder[]>([]);
  const lastCheckRef = useRef(0);

  useEffect(() => {
    if (status !== "authenticated") {
      remindersRef.current = [];
      return;
    }
    let cancelled = false;
    const load = () => {
      void fetch("/api/reminders", { cache: "no-store" })
        .then((response) => response.ok ? response.json() as Promise<{ items?: ScheduledReminder[] }> : { items: [] })
        .then((body) => { if (!cancelled) remindersRef.current = body.items ?? []; })
        .catch(() => undefined);
    };
    load();
    const refreshOnFocus = () => { if (document.visibilityState === "visible") load(); };
    window.addEventListener("focus", refreshOnFocus);
    window.addEventListener(remindersChangedEvent, load);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", refreshOnFocus);
      window.removeEventListener(remindersChangedEvent, load);
    };
  }, [status]);

  useEffect(() => {
    lastCheckRef.current = Date.now();

    function ring(key: string, at: number, title: string, body: string, href: string, action: string) {
      if (!claimOccurrence(key, at)) return;
      showToast(title, "info", { description: body, duration: 15_000, action: { label: action, onClick: () => router.push(href) } });
      void showSystemAlert(title, body, href, key);
    }

    function tick() {
      const now = Date.now();
      const since = lastCheckRef.current;
      lastCheckRef.current = now;
      if (now <= since) return;

      for (const reminder of remindersRef.current) {
        const due = nextOccurrence(reminder, new Date(since));
        if (!due || due.getTime() > now || now - due.getTime() > graceMs) continue;
        const meta = reminderKindMeta[reminder.kind] ?? reminderKindMeta.CUSTOM;
        ring(`${reminder.id}:${due.toISOString()}`, now, reminder.title, reminder.note || `${meta.label} reminder`, meta.href, meta.action);
      }

      const prayer = parsePrayerSettings(readPrayerSnapshot());
      if (prayer && Object.values(prayer.alerts).some(Boolean)) void checkPrayers(prayer, since, now);
    }

    // The calculation library only loads for people who switched prayer alerts on.
    async function checkPrayers(prayer: NonNullable<ReturnType<typeof parsePrayerSettings>>, since: number, now: number) {
      const { alertablePrayers, computePrayerTimes, prayerLabels } = await import("@/lib/prayer/times");
      const today = new Date(now);
      // Check yesterday too so an alert just after midnight (or Isha late at night) isn't missed.
      for (const offset of [-1, 0, 1]) {
        const schedule = computePrayerTimes({ ...prayer.place, method: prayer.method, madhab: prayer.madhab, date: new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset, 12) });
        for (const name of alertablePrayers) {
          if (!prayer.alerts[name]) continue;
          const alertAt = schedule[name].getTime() - prayer.alertOffset * 60_000;
          if (alertAt <= since || alertAt > now || now - alertAt > graceMs) continue;
          const label = prayerLabels[name].label;
          const time = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZone: prayer.place.timeZone }).format(schedule[name]);
          ring(`prayer:${name}:${schedule[name].toISOString()}`, now,
            prayer.alertOffset ? `${label} in ${prayer.alertOffset} minutes` : `It's time for ${label}`,
            `${prayer.place.label} · ${time}`, "/reminders#prayer-times", "View prayer times");
        }
      }
    }

    const interval = window.setInterval(tick, tickMs);
    const onVisible = () => { if (document.visibilityState === "visible") tick(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router]);

  return null;
}
