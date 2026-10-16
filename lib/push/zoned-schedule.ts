/**
 * Reminder times are wall-clock times in the listener's own time zone ("06:00 in Asia/Kolkata").
 * The server needs the matching UTC instants to send background notifications on time.
 */

function partsIn(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", weekday: "short",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return {
    year: Number(value("year")),
    month: Number(value("month")),
    day: Number(value("day")),
    hour: Number(value("hour")),
    minute: Number(value("minute")),
    second: Number(value("second")),
    weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(value("weekday")),
  };
}

/** How far `timeZone` is ahead of UTC at `date`, in milliseconds. */
export function zoneOffsetMs(date: Date, timeZone: string) {
  const local = partsIn(date, timeZone);
  const asUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** The UTC instant of a wall-clock time in `timeZone` (DST gaps move forward, overlaps take the first). */
export function zonedTimeToUtc(input: { year: number; month: number; day: number; hour: number; minute: number }, timeZone: string) {
  const guess = Date.UTC(input.year, input.month - 1, input.day, input.hour, input.minute);
  const firstOffset = zoneOffsetMs(new Date(guess), timeZone);
  let utc = guess - firstOffset;
  const secondOffset = zoneOffsetMs(new Date(utc), timeZone);
  if (secondOffset !== firstOffset) utc = guess - secondOffset;
  return new Date(utc);
}

/**
 * The next time (strictly after `after`) a reminder set for `time` on `days` (0 = Sunday; empty = every day)
 * rings in `timeZone`. Returns null for an invalid zone or time.
 */
export function nextFireTime(schedule: { time: string; days: number[]; timeZone: string }, after: Date): Date | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(schedule.time);
  if (!match) return null;
  let local;
  try {
    local = partsIn(after, schedule.timeZone);
  } catch {
    return null;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const days = schedule.days.length ? new Set(schedule.days) : null;
  for (let offset = 0; offset <= 8; offset += 1) {
    // Walk calendar days in the reminder's zone; UTC arithmetic on the date parts is safe for whole days.
    const day = new Date(Date.UTC(local.year, local.month - 1, local.day + offset));
    const weekday = day.getUTCDay();
    if (days && !days.has(weekday)) continue;
    const candidate = zonedTimeToUtc({ year: day.getUTCFullYear(), month: day.getUTCMonth() + 1, day: day.getUTCDate(), hour, minute }, schedule.timeZone);
    if (candidate.getTime() > after.getTime()) return candidate;
  }
  return null;
}
