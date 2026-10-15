import { describe, expect, it } from "vitest";
import { UserModel } from "@/models/user";
import { PlaylistModel } from "@/models/playlist";
import { SubmissionModel } from "@/models/submission";
import { CopyrightReportModel } from "@/models/copyright-report";
import { CopyrightEmailOutboxModel } from "@/models/copyright-email-outbox";
import { AuditLogModel } from "@/models/audit-log";

describe("private-by-default model settings", () => {
  it("keeps new accounts at the least-privilege role and hides credential material", () => {
    const user = new UserModel({ email: "listener@example.test", name: "Listener" });
    expect(user.role).toBe("USER");
    expect(user.sessionVersion).toBe(0);
    expect(user.oauthAccounts).toEqual([]);
    expect(UserModel.schema.path("oauthAccounts")).toBeDefined();
    expect(UserModel.schema.path("passwordHash").options.select).toBe(false);
    expect(UserModel.schema.path("passwordResetTokenHash").options.select).toBe(false);
    expect(UserModel.schema.path("pendingEmail").options.select).toBe(false);
    expect(UserModel.schema.path("emailChangeTokenHash").options.select).toBe(false);
    expect(UserModel.schema.path("emailChangeExpiresAt").options.select).toBe(false);
  });

  it("keeps new playlists private", () => {
    const playlist = new PlaylistModel({ owner: "507f1f77bcf86cd799439011", title: "Saved" });
    expect(playlist.visibility).toBe("PRIVATE");
  });

  it("keeps submissions in draft and hides pending media and lyrics", () => {
    const submission = new SubmissionModel({
      uploader: "507f1f77bcf86cd799439011",
      title: "Draft recording",
      artistName: "Artist",
      language: "Urdu",
      rightsDeclaration: true,
    });
    expect(submission.status).toBe("DRAFT");
    expect(SubmissionModel.schema.path("audioObjectKey").options.select).toBe(false);
    expect(SubmissionModel.schema.path("lyrics").options.select).toBe(false);
  });

  it("hides copyright claimant contact information by default", () => {
    expect(CopyrightReportModel.schema.path("claimantName").options.select).toBe(false);
    expect(CopyrightReportModel.schema.path("claimantEmail").options.select).toBe(false);
    expect(CopyrightReportModel.schema.path("workDescription").options.select).toBe(false);
    expect(CopyrightReportModel.schema.path("resolutionNote").options.select).toBe(false);
    expect(CopyrightReportModel.schema.path("evidenceObjectKey").options.select).toBe(false);
  });

  it("keeps claimant email outbox contents private by default", () => {
    expect(CopyrightEmailOutboxModel.schema.path("recipientEmail").options.select).toBe(false);
    expect(CopyrightEmailOutboxModel.schema.path("claimantName").options.select).toBe(false);
    expect(CopyrightEmailOutboxModel.schema.path("resolutionNote").options.select).toBe(false);
    expect(CopyrightEmailOutboxModel.schema.path("emailLastError").options.select).toBe(false);
  });

  it("records account and catalog deletion in the audit action schema", () => {
    const actions = AuditLogModel.schema.path("action").options.enum;
    expect(actions).toEqual(expect.arrayContaining(["USER_DELETED", "USER_ROLE_CHANGED", "USER_SUSPENDED", "USER_RESTORED", "ARTIST_DELETED", "ALBUM_DELETED", "TRACK_DELETED"]));
  });
});
