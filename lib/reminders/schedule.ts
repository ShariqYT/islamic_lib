/**
 * Pure scheduling helpers for reminders. Times are wall-clock times in the browser's own zone, so a
 * reminder set for 06:00 rings at 06:00 wherever the listener is.
 */

export type ReminderSchedule = { time: string; days: number[]; enabled?: boolean };

export const weekdayShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const icsDays = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;

export function parseTime(time: string) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) throw new RangeError(`Invalid time: ${time}`);
  return { hours: Number(match[1]), minutes: Number(match[2]) };
}

/** The next moment (strictly after `now`) a reminder should ring, or null when it is switched off. */
export function nextOccurrence(schedule: ReminderSchedule, now: Date): Date | null {
  if (schedule.enabled === false) return null;
  const { hours, minutes } = parseTime(schedule.time);
  const days = schedule.days.length ? new Set(schedule.days) : null;
  for (let offset = 0; offset <= 7; offset += 1) {
    const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hours, minutes, 0, 0);
    if (candidate.getTime() <= now.getTime()) continue;
    if (days && !days.has(candidate.getDay())) continue;
    return candidate;
  }
  return null;
}

/** "Every day", "Weekdays", "Weekends" or a list such as "Mon, Wed, Fri". */
export function describeDays(days: number[]) {
  if (!days.length || days.length === 7) return "Every day";
  const sorted = [...days].sort((left, right) => left - right);
  if (sorted.join() === "1,2,3,4,5") return "Weekdays";
  if (sorted.join() === "0,6") return "Weekends";
  return sorted.map((day) => weekdayShort[day]).join(", ");
}

/** 12-hour label for a 24-hour "HH:MM" time, e.g. "6:30 AM". */
export function formatTime(time: string, locale = "en") {
  const { hours, minutes } = parseTime(time);
  // Newer ICU data separates "AM" with a narrow no-break space; use a plain space everywhere.
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, hours, minutes))).replace(/\u202f/g, " ");
}

/** "in 5 min", "in 3 h 20 min", "tomorrow at 6:00 AM"-style countdown text. */
export function describeCountdown(target: Date, now: Date) {
  const minutes = Math.max(0, Math.round((target.getTime() - now.getTime()) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest ? `in ${hours} h ${rest} min` : `in ${hours} h`;
  const days = Math.round(hours / 24);
  return `in ${days} ${days === 1 ? "day" : "days"}`;
}

function escapeIcsText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Lines over 75 octets are folded as RFC 5545 requires. */
function foldLine(line: string) {
  const parts: string[] = [];
  let rest = line;
  while (new TextEncoder().encode(rest).length > 75) {
    let cut = 74;
    while (new TextEncoder().encode(rest.slice(0, cut)).length > 74) cut -= 1;
    parts.push(rest.slice(0, cut));
    rest = ` ${rest.slice(cut)}`;
  }
  parts.push(rest);
  return parts.join("\r\n");
}

function icsStamp(date: Date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export type CalendarReminder = ReminderSchedule & { id: string; title: string; note?: string; url?: string };

/**
 * An iCalendar file with one repeating event (and an alert) per reminder, so reminders also ring
 * from the phone's or computer's calendar when NasheedLibrary isn't open. Times are "floating"
 * (no zone), which calendars read as local time.
 */
export function buildCalendar(reminders: CalendarReminder[], now: Date) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//NasheedLibrary//Reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:NasheedLibrary reminders"];
  for (const reminder of reminders) {
    if (reminder.enabled === false) continue;
    const first = nextOccurrence({ ...reminder, enabled: true }, new Date(now.getTime() - 60_000)) ?? now;
    const { hours, minutes } = parseTime(reminder.time);
    const start = `${first.getFullYear()}${String(first.getMonth() + 1).padStart(2, "0")}${String(first.getDate()).padStart(2, "0")}T${String(hours).padStart(2, "0")}${String(minutes).padStart(2, "0")}00`;
    const rule = reminder.days.length && reminder.days.length < 7
      ? `RRULE:FREQ=WEEKLY;BYDAY=${[...reminder.days].sort((left, right) => left - right).map((day) => icsDays[day]).join(",")}`
      : "RRULE:FREQ=DAILY";
    const description = [reminder.note, reminder.url].filter(Boolean).join("\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${reminder.id}@nasheedlibrary`,
      `DTSTAMP:${icsStamp(now)}`,
      `DTSTART:${start}`,
      "DURATION:PT10M",
      rule,
      `SUMMARY:${escapeIcsText(reminder.title)}`,
      ...(description ? [`DESCRIPTION:${escapeIcsText(description)}`] : []),
      ...(reminder.url ? [`URL:${reminder.url}`] : []),
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeIcsText(reminder.title)}`,
      "TRIGGER:PT0M",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
