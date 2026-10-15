import { describe, expect, it } from "vitest";
import { hasAdminAccess } from "@/lib/auth/permissions";
import { safeCallbackPath } from "@/lib/auth/redirect";

describe("authentication routes", () => {
  it("accepts safe same-site callback paths and rejects external or malformed URLs", () => {
    expect(safeCallbackPath("/library/liked?page=2", "/library")).toBe("/library/liked?page=2");
    expect(safeCallbackPath("//evil.example/path", "/library")).toBe("/library");
    expect(safeCallbackPath("https://evil.example/path", "/admin")).toBe("/admin");
    expect(safeCallbackPath("/\\evil.example", "/library")).toBe("/library");
    expect(safeCallbackPath(null, "/admin")).toBe("/admin");
  });

  it("allows admin sign-in only for roles with an administration permission", () => {
    expect(hasAdminAccess("MODERATOR")).toBe(true);
    expect(hasAdminAccess("ADMIN")).toBe(true);
    expect(hasAdminAccess("SUPER_ADMIN")).toBe(true);
    expect(hasAdminAccess("USER")).toBe(false);
    expect(hasAdminAccess("CREATOR")).toBe(false);
  });
});
