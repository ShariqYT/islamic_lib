import { describe, expect, it } from "vitest";
import { nextFireTime, zonedTimeToUtc, zoneOffsetMs } from "@/lib/push/zoned-schedule";
import { pushSubscriptionSchema } from "@/lib/validation/push";

describe("background reminder scheduling", () => {
  it("converts wall-clock times in a zone to UTC", () => {
    expect(zonedTimeToUtc({ year: 2026, month: 10, day: 16, hour: 6, minute: 0 }, "Asia/Kolkata").toISOString()).toBe("2026-10-16T00:30:00.000Z");
    expect(zonedTimeToUtc({ year: 2026, month: 7, day: 1, hour: 9, minute: 15 }, "Europe/London").toISOString()).toBe("2026-07-01T08:15:00.000Z");
    expect(zoneOffsetMs(new Date("2026-01-15T12:00:00Z"), "America/New_York")).toBe(-5 * 3_600_000);
  });

  it("finds the next daily occurrence after now", () => {
    const after = new Date("2026-10-16T01:00:00Z"); // 06:30 in Kolkata
    expect(nextFireTime({ time: "06:00", days: [], timeZone: "Asia/Kolkata" }, after)?.toISOString()).toBe("2026-10-17T00:30:00.000Z");
    expect(nextFireTime({ time: "21:00", days: [], timeZone: "Asia/Kolkata" }, after)?.toISOString()).toBe("2026-10-16T15:30:00.000Z");
  });

  it("respects the chosen weekdays in the reminder's own zone", () => {
    // Friday 16 Oct 2026; a Friday-only reminder at 10:00 Kolkata time that already passed moves to next Friday.
    const after = new Date("2026-10-16T06:00:00Z");
    expect(nextFireTime({ time: "10:00", days: [5], timeZone: "Asia/Kolkata" }, after)?.toISOString()).toBe("2026-10-23T04:30:00.000Z");
    expect(nextFireTime({ time: "13:00", days: [1, 2, 3, 4, 5], timeZone: "Asia/Kolkata" }, after)?.toISOString()).toBe("2026-10-16T07:30:00.000Z");
  });

  it("keeps local time across a daylight-saving change", () => {
    const before = new Date("2026-03-07T12:00:00Z");
    const first = nextFireTime({ time: "07:00", days: [], timeZone: "America/New_York" }, before)!;
    const second = nextFireTime({ time: "07:00", days: [], timeZone: "America/New_York" }, first)!;
    expect(first.toISOString()).toBe("2026-03-08T11:00:00.000Z");
    expect(second.toISOString()).toBe("2026-03-09T11:00:00.000Z");
  });

  it("rejects invalid input", () => {
    expect(nextFireTime({ time: "25:00", days: [], timeZone: "UTC" }, new Date())).toBeNull();
    expect(nextFireTime({ time: "06:00", days: [], timeZone: "Mars/Olympus" }, new Date())).toBeNull();
  });

  it("only accepts HTTPS push endpoints", () => {
    const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };
    expect(pushSubscriptionSchema.safeParse({ endpoint: "https://fcm.googleapis.com/fcm/send/abc", keys, timeZone: "Asia/Kolkata" }).success).toBe(true);
    expect(pushSubscriptionSchema.safeParse({ endpoint: "http://example.com/push", keys }).success).toBe(false);
  });
});
