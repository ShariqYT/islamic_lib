import { describe, expect, it } from "vitest";
import { transitionCopyrightReport } from "@/lib/copyright/transitions";
import { copyrightReportSchema, copyrightReviewSchema, hasSupportedEvidenceSignature } from "@/lib/validation/copyright";
import { hasPermission } from "@/lib/auth/permissions";

const trackId = "64b000000000000000000001";

describe("copyright report intake validation", () => {
  it("normalizes claimant email and accepts an affirmed report", () => {
    expect(copyrightReportSchema.parse({
      trackId,
      claimantName: "  Rights Holder  ",
      claimantEmail: "  HOLDER@EXAMPLE.COM ",
      workDescription: "I own the recording listed at the linked catalog page.",
      claimOfAuthority: true,
    })).toEqual({
      trackId,
      claimantName: "Rights Holder",
      claimantEmail: "holder@example.com",
      workDescription: "I own the recording listed at the linked catalog page.",
      claimOfAuthority: true,
    });
  });

  it("rejects missing authority affirmation, short details, and unknown fields", () => {
    const base = { claimantName: "Rights Holder", claimantEmail: "holder@example.com", workDescription: "A detailed enough rights report.", claimOfAuthority: true };
    expect(copyrightReportSchema.safeParse({ ...base, claimOfAuthority: false }).success).toBe(false);
    expect(copyrightReportSchema.safeParse({ ...base, workDescription: "Too short" }).success).toBe(false);
    expect(copyrightReportSchema.safeParse({ ...base, extra: "not allowed" }).success).toBe(false);
  });

  it("accepts bounded evidence metadata only when type and extension agree", () => {
    const base = { claimantName: "Rights Holder", claimantEmail: "holder@example.com", workDescription: "A detailed enough rights report.", claimOfAuthority: true };
    expect(copyrightReportSchema.safeParse({ ...base, evidence: { filename: "proof.pdf", contentType: "application/pdf", sizeBytes: 1_024 } }).success).toBe(true);
    expect(copyrightReportSchema.safeParse({ ...base, evidence: { filename: "proof.exe", contentType: "application/pdf", sizeBytes: 1_024 } }).success).toBe(false);
    expect(copyrightReportSchema.safeParse({ ...base, evidence: { filename: "proof.png", contentType: "image/png", sizeBytes: 11 * 1024 * 1024 } }).success).toBe(false);
    expect(hasSupportedEvidenceSignature("application/pdf", new TextEncoder().encode("%PDF-1.7"))).toBe(true);
    expect(hasSupportedEvidenceSignature("image/png", Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
    expect(hasSupportedEvidenceSignature("image/jpeg", Uint8Array.from([0xff, 0xd8, 0xff, 0x00]))).toBe(true);
  });

  it("requires a resolution note for final decisions", () => {
    expect(copyrightReviewSchema.safeParse({ action: "start" }).success).toBe(true);
    expect(copyrightReviewSchema.safeParse({ action: "takedown" }).success).toBe(false);
    expect(copyrightReviewSchema.safeParse({ action: "takedown", resolutionNote: "Verified rights claim." }).success).toBe(true);
  });
});

describe("copyright report decisions", () => {
  it("allows authorized moderation roles to review reports", () => {
    expect(hasPermission("MODERATOR", "copyright:review")).toBe(true);
    expect(hasPermission("USER", "copyright:review")).toBe(false);
  });

  it("requires review to start before recording a decision", () => {
    expect(transitionCopyrightReport({ from: "OPEN", action: "start", hasTrack: true })).toEqual({ ok: true, status: "IN_REVIEW" });
    expect(transitionCopyrightReport({ from: "OPEN", action: "resolve", resolutionNote: "This report was reviewed.", hasTrack: true })).toEqual({ ok: false, reason: "INVALID_TRANSITION" });
  });

  it("requires an identified track for a takedown and a note for every final action", () => {
    expect(transitionCopyrightReport({ from: "IN_REVIEW", action: "takedown", resolutionNote: "Verified infringement claim.", hasTrack: false })).toEqual({ ok: false, reason: "TRACK_REQUIRED" });
    expect(transitionCopyrightReport({ from: "IN_REVIEW", action: "resolve", resolutionNote: "  ", hasTrack: true })).toEqual({ ok: false, reason: "NOTE_REQUIRED" });
    expect(transitionCopyrightReport({ from: "IN_REVIEW", action: "takedown", resolutionNote: " Verified ownership claim. ", hasTrack: true })).toEqual({ ok: true, status: "TAKEDOWN", resolutionNote: "Verified ownership claim." });
  });

  it("does not allow decisions on reports that are already closed", () => {
    expect(transitionCopyrightReport({ from: "TAKEDOWN", action: "resolve", resolutionNote: "Close duplicate report.", hasTrack: true })).toEqual({ ok: false, reason: "INVALID_TRANSITION" });
  });
});
