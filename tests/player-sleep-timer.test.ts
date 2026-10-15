import { describe, expect, it } from "vitest";
import { getSleepTimerDeadline, isSleepTimerExpired } from "@/lib/player/sleep-timer";

describe("player sleep timer", () => {
  it("sets a duration deadline from the selected interval", () => {
    expect(getSleepTimerDeadline("15", 1_000)).toBe(901_000);
    expect(getSleepTimerDeadline("60", 10_000)).toBe(3_610_000);
  });

  it("uses no clock deadline for off and end-of-track modes", () => {
    expect(getSleepTimerDeadline("off", 10_000)).toBeNull();
    expect(getSleepTimerDeadline("end", 10_000)).toBeNull();
  });

  it("expires at the deadline and remains active beforehand", () => {
    expect(isSleepTimerExpired(20_000, 19_999)).toBe(false);
    expect(isSleepTimerExpired(20_000, 20_000)).toBe(true);
    expect(isSleepTimerExpired(null, 20_000)).toBe(false);
  });
});
