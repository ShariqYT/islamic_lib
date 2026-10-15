import { describe, expect, it } from "vitest";
import { hasPermission } from "@/lib/auth/permissions";
import { canUploaderCancelSubmission, transitionSubmission } from "@/lib/submissions/transitions";

describe("role permissions", () => {
  it("keeps catalog administration and role management separate", () => {
    expect(hasPermission("ADMIN", "catalog:manage")).toBe(true);
    expect(hasPermission("USER", "account:manage-own")).toBe(true);
    expect(hasPermission("ADMIN", "account:manage-own")).toBe(true);
    expect(hasPermission("ADMIN", "users:manage-roles")).toBe(false);
    expect(hasPermission("SUPER_ADMIN", "users:manage-roles")).toBe(true);
  });
});

describe("submission transitions", () => {
  it("lets uploaders withdraw only before a reviewer starts", () => {
    expect(canUploaderCancelSubmission("DRAFT")).toBe(true);
    expect(canUploaderCancelSubmission("UPLOADING")).toBe(true);
    expect(canUploaderCancelSubmission("PENDING")).toBe(true);
    expect(canUploaderCancelSubmission("IN_REVIEW")).toBe(false);
    expect(canUploaderCancelSubmission("APPROVED")).toBe(false);
  });

  it("allows an uploader to begin an upload for their own draft", () => {
    expect(transitionSubmission({
      from: "DRAFT",
      to: "UPLOADING",
      actorRole: "USER",
      isUploader: true,
    })).toEqual({ ok: true, status: "UPLOADING" });
  });

  it("rejects review actions by a regular user", () => {
    expect(transitionSubmission({
      from: "PENDING",
      to: "IN_REVIEW",
      actorRole: "USER",
      isUploader: false,
    })).toEqual({ ok: false, reason: "FORBIDDEN" });
  });

  it("requires an actionable note before rejection", () => {
    expect(transitionSubmission({
      from: "IN_REVIEW",
      to: "REJECTED",
      actorRole: "MODERATOR",
      isUploader: false,
      reviewNote: "No",
    })).toEqual({ ok: false, reason: "REVIEW_NOTE_REQUIRED" });
  });

  it("allows a moderator to reject with a recorded review note", () => {
    expect(transitionSubmission({
      from: "IN_REVIEW",
      to: "REJECTED",
      actorRole: "MODERATOR",
      isUploader: false,
      reviewNote: "Please provide proof of authorization.",
    })).toEqual({
      ok: true,
      status: "REJECTED",
      reviewNote: "Please provide proof of authorization.",
    });
  });

  it("does not allow skipped review states", () => {
    expect(transitionSubmission({
      from: "DRAFT",
      to: "APPROVED",
      actorRole: "SUPER_ADMIN",
      isUploader: false,
    })).toEqual({ ok: false, reason: "INVALID_TRANSITION" });
  });
});
