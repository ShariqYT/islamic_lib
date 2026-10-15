import { describe, expect, it } from "vitest";
import { accountDeletionSchema, accountPasswordChangeSchema, accountProfileSchema, emailChangeCompletionSchema, emailChangeRequestSchema, emailVerificationCodeSchema, loginCredentialsSchema, passwordResetCompletionSchema, passwordResetRequestSchema, registrationSchema, verificationCodeResendSchema } from "@/lib/validation/auth";

describe("authentication input schemas", () => {
  it("normalizes email addresses", () => {
    expect(loginCredentialsSchema.parse({ email: "  LISTENER@EXAMPLE.COM ", password: "passphrase" }).email)
      .toBe("listener@example.com");
  });

  it("requires a long registration passphrase and bounded identity fields", () => {
    expect(registrationSchema.safeParse({
      email: "listener@example.com",
      name: "Listener",
      password: "short",
    }).success).toBe(false);
    expect(registrationSchema.safeParse({
      email: "listener@example.com",
      name: "Listener",
      password: "a sufficiently long passphrase",
    }).success).toBe(true);
  });

  it("validates reset requests and one-time token payloads", () => {
    expect(passwordResetRequestSchema.safeParse({ email: "listener@example.com" }).success).toBe(true);
    expect(passwordResetCompletionSchema.safeParse({ token: "short", password: "a sufficiently long passphrase" }).success).toBe(false);
    expect(passwordResetCompletionSchema.safeParse({ token: "a".repeat(43), password: "a sufficiently long passphrase" }).success).toBe(true);
  });

  it("accepts normalized email addresses with exactly eight numeric verification digits", () => {
    expect(emailVerificationCodeSchema.parse({ email: " Listener@Example.com ", code: "00123456" }))
      .toEqual({ email: "listener@example.com", code: "00123456" });
    expect(emailVerificationCodeSchema.safeParse({ email: "listener@example.com", code: "1234567" }).success).toBe(false);
    expect(emailVerificationCodeSchema.safeParse({ email: "listener@example.com", code: "1234abcd" }).success).toBe(false);
    expect(verificationCodeResendSchema.safeParse({ email: "listener@example.com", extra: true }).success).toBe(false);
  });

  it("normalizes strict profile updates", () => {
    expect(accountProfileSchema.parse({ name: "  Listener  " })).toEqual({ name: "Listener" });
    expect(accountProfileSchema.safeParse({ name: "Listener", email: "attacker@example.com" }).success).toBe(false);
    expect(accountProfileSchema.safeParse({ name: "A" }).success).toBe(false);
  });

  it("requires a different, sufficiently long account password", () => {
    expect(accountPasswordChangeSchema.safeParse({ currentPassword: "old passphrase", newPassword: "new sufficiently long passphrase" }).success).toBe(true);
    expect(accountPasswordChangeSchema.safeParse({ currentPassword: "same sufficiently long passphrase", newPassword: "same sufficiently long passphrase" }).success).toBe(false);
    expect(accountPasswordChangeSchema.safeParse({ currentPassword: "old passphrase", newPassword: "short" }).success).toBe(false);
  });

  it("requires current-password and exact DELETE confirmation for account removal", () => {
    expect(accountDeletionSchema.safeParse({ currentPassword: "correct horse battery", confirmation: "DELETE" }).success).toBe(true);
    expect(accountDeletionSchema.safeParse({ currentPassword: "correct horse battery", confirmation: "delete" }).success).toBe(false);
    expect(accountDeletionSchema.safeParse({ currentPassword: "correct horse battery", confirmation: "DELETE", force: true }).success).toBe(false);
    expect(accountDeletionSchema.safeParse({ currentPassword: "", confirmation: "DELETE" }).success).toBe(false);
  });

  it("normalizes verified email-change requests and validates confirmation tokens", () => {
    expect(emailChangeRequestSchema.parse({ email: "  NEW@EXAMPLE.COM ", currentPassword: "correct horse battery" })).toEqual({
      email: "new@example.com",
      currentPassword: "correct horse battery",
    });
    expect(emailChangeRequestSchema.safeParse({ email: "not-an-email", currentPassword: "pass" }).success).toBe(false);
    expect(emailChangeCompletionSchema.safeParse({ token: "a".repeat(43) }).success).toBe(true);
  });
});
