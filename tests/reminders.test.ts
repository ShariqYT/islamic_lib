import { describe, expect, it } from "vitest";
import { buildCalendar, describeCountdown, describeDays, formatTime, nextOccurrence } from "@/lib/reminders/schedule";
import { reminderInputSchema, reminderUpdateSchema } from "@/lib/validation/reminders";
import { computePrayerTimes, nextPrayer, qiblaDirection } from "@/lib/prayer/times";

describe("reminder scheduling", () => {
  const wednesdayMorning = new Date(2026, 9, 14, 8, 30); // Wed 14 Oct 2026, 08:30 local

  it("rings later today, or tomorrow once today's time has passed", () => {
    expect(nextOccurrence({ time: "09:00", days: [] }, wednesdayMorning)).toEqual(new Date(2026, 9, 14, 9, 0));
    expect(nextOccurrence({ time: "08:00", days: [] }, wednesdayMorning)).toEqual(new Date(2026, 9, 15, 8, 0));
  });

  it("respects chosen weekdays and paused reminders", () => {
    expect(nextOccurrence({ time: "10:00", days: [5] }, wednesdayMorning)).toEqual(new Date(2026, 9, 16, 10, 0));
    expect(nextOccurrence({ time: "08:00", days: [3] }, wednesdayMorning)).toEqual(new Date(2026, 9, 21, 8, 0));
    expect(nextOccurrence({ time: "09:00", days: [], enabled: false }, wednesdayMorning)).toBeNull();
  });

  it("describes schedules in plain words", () => {
    expect(describeDays([])).toBe("Every day");
    expect(describeDays([1, 2, 3, 4, 5])).toBe("Weekdays");
    expect(describeDays([6, 0])).toBe("Weekends");
    expect(describeDays([5, 1])).toBe("Mon, Fri");
    expect(formatTime("06:05")).toBe("6:05 AM");
    expect(formatTime("21:30")).toBe("9:30 PM");
    expect(describeCountdown(new Date(wednesdayMorning.getTime() + 200 * 60_000), wednesdayMorning)).toBe("in 3 h 20 min");
  });

  it("exports repeating calendar events with an alert", () => {
    const calendar = buildCalendar([
      { id: "a1", title: "Surah Al-Kahf, Friday", time: "10:00", days: [5], note: "Read; reflect", url: "https://example.com/quran" },
      { id: "b2", title: "Paused", time: "07:00", days: [], enabled: false },
    ], wednesdayMorning);
    expect(calendar).toContain("BEGIN:VCALENDAR\r\n");
    expect(calendar).toContain("RRULE:FREQ=WEEKLY;BYDAY=FR");
    expect(calendar).toContain("DTSTART:20261016T100000");
    expect(calendar).toContain("SUMMARY:Surah Al-Kahf\\, Friday");
    expect(calendar).toContain("DESCRIPTION:Read\\; reflect\\nhttps://example.com/quran");
    expect(calendar).toContain("BEGIN:VALARM");
    expect(calendar).not.toContain("Paused");
    expect(calendar.split("\r\n").every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
  });
});

describe("reminder validation", () => {
  it("normalises days and fills defaults", () => {
    const parsed = reminderInputSchema.parse({ title: " Morning adhkar ", time: "06:00", days: [3, 1, 1], timeZone: "Asia/Kolkata", note: "" });
    expect(parsed).toMatchObject({ title: "Morning adhkar", kind: "CUSTOM", days: [1, 3], enabled: true, timeZone: "Asia/Kolkata" });
    expect(parsed.note).toBeUndefined();
    expect(reminderInputSchema.parse({ title: "Daily", time: "06:00", days: [0, 1, 2, 3, 4, 5, 6] }).days).toEqual([]);
  });

  it("rejects bad times, zones and empty updates", () => {
    expect(reminderInputSchema.safeParse({ title: "x", time: "24:00" }).success).toBe(false);
    expect(reminderInputSchema.safeParse({ title: "x", time: "6:00" }).success).toBe(false);
    expect(reminderInputSchema.safeParse({ title: "x", time: "06:00", timeZone: "Mars/Olympus" }).success).toBe(false);
    expect(reminderUpdateSchema.safeParse({}).success).toBe(false);
    expect(reminderUpdateSchema.parse({ enabled: false })).toEqual({ enabled: false });
  });
});

describe("prayer times", () => {
  const makkah = { latitude: 21.3891, longitude: 39.8579, method: "UmmAlQura" as const, madhab: "shafi" as const };

  it("orders the day's prayers", () => {
    const times = computePrayerTimes({ ...makkah, date: new Date(2026, 9, 16, 12) });
    const order = [times.fajr, times.sunrise, times.dhuhr, times.asr, times.maghrib, times.isha].map((time) => time.getTime());
    expect([...order].sort((left, right) => left - right)).toEqual(order);
  });

  it("puts Hanafi Asr later than the standard Asr", () => {
    const date = new Date(2026, 9, 16, 12);
    expect(computePrayerTimes({ ...makkah, madhab: "hanafi", date }).asr.getTime()).toBeGreaterThan(computePrayerTimes({ ...makkah, date }).asr.getTime());
  });

  it("finds the next prayer, rolling over to tomorrow's Fajr after Isha", () => {
    const times = computePrayerTimes({ ...makkah, date: new Date(2026, 9, 16, 12) });
    expect(nextPrayer(makkah, new Date(times.dhuhr.getTime() - 60_000))?.name).toBe("dhuhr");
    expect(nextPrayer(makkah, new Date(times.isha.getTime() + 60_000))?.name).toBe("fajr");
  });

  it("points the qibla west from India", () => {
    const kanpur = qiblaDirection(26.4499, 80.3319);
    expect(kanpur).toBeGreaterThan(260);
    expect(kanpur).toBeLessThan(280);
  });
});
