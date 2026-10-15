import { describe, expect, it } from "vitest";
import { creatorProfileSchema, creatorProfileStatusSchema } from "@/lib/validation/creator";

describe("creator profile validation", () => {
  it("trims profile text and accepts HTTPS social links", () => {
    expect(creatorProfileSchema.parse({
      displayName: "  The Nasheed Studio  ",
      biography: "  A small independent studio.  ",
      websiteUrl: "https://studio.example/",
      socialLinks: ["https://social.example/studio"],
    })).toMatchObject({ displayName: "The Nasheed Studio", biography: "A small independent studio." });
  });

  it("rejects unsafe links and unsupported review states", () => {
    expect(creatorProfileSchema.safeParse({ displayName: "Creator", websiteUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(creatorProfileSchema.safeParse({ displayName: "Creator", socialLinks: Array(11).fill("https://social.example") }).success).toBe(false);
    expect(creatorProfileStatusSchema.safeParse({ status: "ADMIN" }).success).toBe(false);
  });
});
