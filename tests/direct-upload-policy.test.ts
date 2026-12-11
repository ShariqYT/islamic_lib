import { describe, expect, it } from "vitest";
import { canCancelDirectReview } from "@/lib/submissions/direct-upload-policy";

describe("direct upload withdrawal during review", () => {
  const own = { enabled: true, adminDirect: true, status: "IN_REVIEW", reviewerId: "admin", uploaderId: "admin" };
  it("only permits the uploader's own direct review", () => {
    expect(canCancelDirectReview(own)).toBe(true);
    for (const change of [{ enabled: false }, { adminDirect: false }, { status: "APPROVED" }, { reviewerId: "other" }, { reviewerId: null }]) {
      expect(canCancelDirectReview({ ...own, ...change })).toBe(false);
    }
  });
});
