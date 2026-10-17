import { describe, expect, it } from "vitest";
import { maxProfileAvatarBytes, profileAvatarRequestSchema } from "@/lib/validation/account-avatar";

describe("account profile photo requests", () => {
  it("accepts supported images within the small upload limit", () => {
    expect(profileAvatarRequestSchema.safeParse({
      action: "prepare",
      contentType: "image/webp",
      sizeBytes: 900_000,
    }).success).toBe(true);
  });

  it("rejects unsupported image types and oversized files", () => {
    expect(profileAvatarRequestSchema.safeParse({
      action: "prepare",
      contentType: "image/gif",
      sizeBytes: 100,
    }).success).toBe(false);
    expect(profileAvatarRequestSchema.safeParse({
      action: "prepare",
      contentType: "image/png",
      sizeBytes: maxProfileAvatarBytes + 1,
    }).success).toBe(false);
  });

  it("only accepts the completion fields needed to match an upload", () => {
    expect(profileAvatarRequestSchema.safeParse({
      action: "complete",
      objectKey: "user-avatars/user-1/123.png",
      contentType: "image/png",
      sizeBytes: 120,
      userId: "someone-else",
    }).success).toBe(false);
  });
});
