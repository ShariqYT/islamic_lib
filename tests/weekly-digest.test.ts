import { describe, expect, it } from "vitest";
import { digestUnsubscribePath, digestUnsubscribeToken, isoWeekKey, verifyDigestUnsubscribeToken } from "@/lib/email/digest-token";

describe("weekly digest", () => {
  const key = "test-secret-that-is-long-enough";

  it("signs unsubscribe links per listener", () => {
    const token = digestUnsubscribeToken("64b7f3c2a1d4e5f6a7b8c9d0", key);
    expect(verifyDigestUnsubscribeToken("64b7f3c2a1d4e5f6a7b8c9d0", token, key)).toBe(true);
    expect(verifyDigestUnsubscribeToken("64b7f3c2a1d4e5f6a7b8c9d1", token, key)).toBe(false);
    expect(verifyDigestUnsubscribeToken("64b7f3c2a1d4e5f6a7b8c9d0", `${token}x`, key)).toBe(false);
    expect(digestUnsubscribePath("64b7f3c2a1d4e5f6a7b8c9d0", key)).toBe(`/api/email/unsubscribe?u=64b7f3c2a1d4e5f6a7b8c9d0&t=${encodeURIComponent(token)}`);
  });

  it("groups days into ISO weeks starting on Monday", () => {
    expect(isoWeekKey(new Date("2026-10-12T00:00:00Z"))).toBe("2026-W42");
    expect(isoWeekKey(new Date("2026-10-18T23:59:00Z"))).toBe("2026-W42");
    expect(isoWeekKey(new Date("2026-10-19T00:00:00Z"))).toBe("2026-W43");
    expect(isoWeekKey(new Date("2027-01-01T12:00:00Z"))).toBe("2026-W53");
  });
});
