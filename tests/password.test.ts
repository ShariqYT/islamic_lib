import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";

describe("password hashing", () => {
  it("verifies a password without storing the original value", async () => {
    const password = "a secure listening passphrase";
    const encoded = await hashPassword(password);

    expect(encoded).toMatch(/^scrypt\$32768\$8\$1\$/);
    expect(encoded).not.toContain(password);
    await expect(verifyPassword(password, encoded)).resolves.toBe(true);
    await expect(verifyPassword("a different passphrase", encoded)).resolves.toBe(false);
  });

  it("does not accept unsupported hashes", async () => {
    await expect(verifyPassword("passphrase", "invalid")).resolves.toBe(false);
  });
});
