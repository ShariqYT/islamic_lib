import { describe, expect, it } from "vitest";
import { currentSeason, daysBetween, formatHijri, nextHijriOccurrence, toHijri, upcomingIslamicEvents } from "@/lib/hijri/calendar";
import { compassPoint, distanceToKaabaKm, headingFromOrientation, isFacing, shortestTurn } from "@/lib/prayer/qibla";
import { qiblaDirection } from "@/lib/prayer/times";

describe("Hijri calendar", () => {
  it("converts Gregorian dates with the Umm al-Qura calendar", () => {
    expect(toHijri(new Date("2026-10-16T12:00:00Z"), "Asia/Kolkata")).toEqual({ day: 5, month: 5, year: 1448 });
    expect(toHijri(new Date("2026-05-27T12:00:00Z"), "Asia/Riyadh")).toEqual({ day: 10, month: 12, year: 1447 });
    expect(formatHijri({ day: 1, month: 9, year: 1448 })).toBe("1 Ramadan 1448 AH");
  });

  it("finds the next occurrence of a Hijri date", () => {
    const ramadan = nextHijriOccurrence(9, 1, new Date(2026, 9, 16, 12), "Asia/Riyadh");
    expect(ramadan).not.toBeNull();
    expect(toHijri(ramadan!, "Asia/Riyadh")).toMatchObject({ month: 9, day: 1 });
    expect(daysBetween(new Date(2026, 9, 16), ramadan!)).toBeGreaterThan(100);
  });

  it("orders the year's events by date", () => {
    const events = upcomingIslamicEvents(new Date(2026, 9, 16, 12), "Asia/Riyadh");
    expect(events).toHaveLength(10);
    expect(events.map((event) => event.id)).toEqual(expect.arrayContaining(["mawlid", "isra-miraj", "mid-shaban", "eid-al-adha"]));
    expect(events.map((event) => event.date.getTime())).toEqual([...events.map((event) => event.date.getTime())].sort((a, b) => a - b));
  });

  it("recognises Ramadan, both Eids and the first ten days of Dhu al-Hijjah", () => {
    expect(currentSeason({ day: 12, month: 9, year: 1448 })).toEqual({ kind: "ramadan", day: 12, daysLeft: 18 });
    expect(currentSeason({ day: 2, month: 10, year: 1448 })).toEqual({ kind: "eid-al-fitr", day: 2 });
    expect(currentSeason({ day: 9, month: 12, year: 1447 })).toEqual({ kind: "dhul-hijjah", day: 9 });
    expect(currentSeason({ day: 10, month: 12, year: 1447 })).toEqual({ kind: "eid-al-adha", day: 1 });
    expect(currentSeason({ day: 5, month: 5, year: 1448 })).toEqual({ kind: "none" });
  });
});

describe("Qibla", () => {
  it("points west from India and about 4,100 km away", () => {
    const bearing = qiblaDirection(26.4499, 80.3319);
    expect(bearing).toBeGreaterThan(260);
    expect(bearing).toBeLessThan(280);
    expect(compassPoint(bearing)).toBe("W");
    const distance = distanceToKaabaKm(26.4499, 80.3319);
    expect(distance).toBeGreaterThan(3_900);
    expect(distance).toBeLessThan(4_400);
  });

  it("turns the shortest way and detects facing the Qibla", () => {
    expect(shortestTurn(350, 10)).toBe(20);
    expect(shortestTurn(10, 350)).toBe(-20);
    expect(isFacing(266, 263)).toBe(true);
    expect(isFacing(266, 250)).toBe(false);
  });

  it("reads headings from iOS and absolute Android orientation events", () => {
    expect(headingFromOrientation({ webkitCompassHeading: 91.5, alpha: 10, absolute: false })).toBeCloseTo(91.5);
    expect(headingFromOrientation({ alpha: 90, absolute: true })).toBe(270);
    expect(headingFromOrientation({ alpha: 90, absolute: false })).toBeNull();
  });
});
