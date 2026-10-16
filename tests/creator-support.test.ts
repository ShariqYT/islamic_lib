import { describe, expect, it } from "vitest";
import { hasSupport, isValidSupportLink, upiPaymentUri } from "@/lib/creator/support";
import { creatorProfileSchema } from "@/lib/validation/creator";
import { verifiedProfileNeedsReview } from "@/lib/creator/policy";

describe("sadaqah jar", () => {
  it("only accepts HTTPS links that belong to the chosen provider", () => {
    expect(isValidSupportLink({ provider: "paypal", url: "https://paypal.me/hamza" })).toBe(true);
    expect(isValidSupportLink({ provider: "paypal", url: "https://paypal.me.evil.example/hamza" })).toBe(false);
    expect(isValidSupportLink({ provider: "kofi", url: "http://ko-fi.com/hamza" })).toBe(false);
    expect(isValidSupportLink({ provider: "other", url: "https://example.org/donate" })).toBe(true);
  });

  it("builds UPI payment links", () => {
    expect(upiPaymentUri("hamza@okaxis", "Hamza Qureshi")).toBe("upi://pay?pa=hamza%40okaxis&pn=Hamza%20Qureshi&cu=INR&tn=Sadaqah%20via%20NasheedLibrary");
  });

  it("validates the profile's support section", () => {
    const parsed = creatorProfileSchema.parse({ displayName: "Hamza", support: { message: " Thank you ", links: [{ provider: "kofi", url: "https://ko-fi.com/hamza" }], upiId: "hamza@okaxis" } });
    expect(parsed.support).toEqual({ message: "Thank you", links: [{ provider: "kofi", url: "https://ko-fi.com/hamza" }], upiId: "hamza@okaxis" });
    expect(creatorProfileSchema.safeParse({ displayName: "Hamza", support: { links: [{ provider: "patreon", url: "https://paypal.me/x" }] } }).success).toBe(false);
    expect(creatorProfileSchema.safeParse({ displayName: "Hamza", support: { links: [], upiId: "not a upi" } }).success).toBe(false);
    expect(hasSupport({ links: [] })).toBe(false);
  });

  it("sends a verified profile back to review when donation details change", () => {
    const current = { status: "VERIFIED" as const, displayName: "Hamza", socialLinks: [], support: { links: [{ provider: "kofi" as const, url: "https://ko-fi.com/hamza" }] } };
    const same = creatorProfileSchema.parse({ displayName: "Hamza", support: { links: [{ provider: "kofi", url: "https://ko-fi.com/hamza" }] } });
    const changed = creatorProfileSchema.parse({ displayName: "Hamza", support: { links: [{ provider: "kofi", url: "https://ko-fi.com/someone-else" }] } });
    expect(verifiedProfileNeedsReview(current, same)).toBe(false);
    expect(verifiedProfileNeedsReview(current, changed)).toBe(true);
  });
});
