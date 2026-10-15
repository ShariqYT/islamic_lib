import { describe, expect, it } from "vitest";
import { notificationEmailMaxAttempts, notificationEmailRetryDelay, safeEmailErrorCode } from "@/lib/email/outbox-policy";

describe("notification email retry policy", () => {
  it("uses capped exponential-ish retry delays and a finite attempt limit", () => {
    expect(notificationEmailMaxAttempts).toBe(5);
    expect([1, 2, 3, 4, 5, 6].map(notificationEmailRetryDelay)).toEqual([
      60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000, 60 * 60_000, 60 * 60_000,
    ]);
  });

  it("keeps only short transport error codes and hides message details", () => {
    expect(safeEmailErrorCode({ code: "ETIMEDOUT", message: "secret host and recipient" })).toBe("ETIMEDOUT");
    expect(safeEmailErrorCode({ code: "bad code\r\nsecret" })).toBe("badcodesecret");
    expect(safeEmailErrorCode(new Error("recipient address"))).toBe("DELIVERY_FAILED");
  });
});
