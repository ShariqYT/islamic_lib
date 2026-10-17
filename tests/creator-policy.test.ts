import { describe, expect, it } from "vitest";
import { verifiedProfileNeedsReview } from "@/lib/creator/policy";

const details = {
  displayName: "Creator",
  biography: "A short introduction",
  websiteUrl: "https://example.org",
  socialLinks: ["https://example.org/creator"],
};

describe("verified creator profile edits", () => {
  it("keeps unchanged verified profiles verified", () => {
    expect(verifiedProfileNeedsReview({ ...details, status: "VERIFIED" }, { ...details })).toBe(false);
  });

  it("returns changed verified details to review", () => {
    expect(verifiedProfileNeedsReview({ ...details, status: "VERIFIED" }, { ...details, biography: "Updated introduction" })).toBe(true);
  });

  it("does not alter review state for pending profiles", () => {
    expect(verifiedProfileNeedsReview({ ...details, status: "PENDING" }, { ...details, websiteUrl: "https://new.example.org" })).toBe(false);
  });
});
