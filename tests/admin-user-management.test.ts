import { describe, expect, it } from "vitest";
import { canManageUserRole, wouldRemoveLastActiveSuperAdmin } from "@/lib/admin/users/rules";
import { hasPermission } from "@/lib/auth/permissions";
import { adminUserListQuerySchema, adminUserUpdateRequestSchema } from "@/lib/validation/admin-user";

const userId = "507f1f77bcf86cd799439011";

describe("admin user management", () => {
  it("bounds and validates server-side user filters", () => {
    expect(adminUserListQuerySchema.parse({ q: "   ", page: "2", status: "SUSPENDED" })).toEqual({
      q: undefined,
      page: 2,
      limit: 25,
      status: "SUSPENDED",
    });
    expect(adminUserListQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(adminUserListQuerySchema.safeParse({ limit: "100" }).success).toBe(false);
    expect(adminUserListQuerySchema.safeParse({ status: "DELETED" }).success).toBe(false);
  });

  it("accepts only a valid user id and role or access-status change", () => {
    expect(adminUserUpdateRequestSchema.safeParse({ userId, status: "SUSPENDED" }).success).toBe(true);
    expect(adminUserUpdateRequestSchema.safeParse({ userId, role: "MODERATOR" }).success).toBe(true);
    expect(adminUserUpdateRequestSchema.safeParse({ userId, status: "DELETED" }).success).toBe(false);
    expect(adminUserUpdateRequestSchema.safeParse({ userId: "bad", status: "ACTIVE" }).success).toBe(false);
    expect(adminUserUpdateRequestSchema.safeParse({ userId, role: "ADMIN", extra: true }).success).toBe(false);
    expect(adminUserUpdateRequestSchema.safeParse({ userId }).success).toBe(false);
  });

  it("keeps role changes limited to super administrators", () => {
    expect(hasPermission("ADMIN", "users:manage")).toBe(true);
    expect(hasPermission("ADMIN", "users:manage-roles")).toBe(false);
    expect(hasPermission("SUPER_ADMIN", "users:manage-roles")).toBe(true);
    expect(hasPermission("MODERATOR", "users:manage")).toBe(false);
    expect(canManageUserRole("ADMIN", "USER")).toBe(true);
    expect(canManageUserRole("ADMIN", "ADMIN")).toBe(false);
    expect(canManageUserRole("ADMIN", "SUPER_ADMIN")).toBe(false);
    expect(canManageUserRole("SUPER_ADMIN", "SUPER_ADMIN")).toBe(true);
    expect(canManageUserRole("USER", "USER")).toBe(false);
  });

  it("prevents demotion or suspension of the last active super administrator", () => {
    const base = {
      currentRole: "SUPER_ADMIN" as const,
      currentStatus: "ACTIVE" as const,
      nextRole: "ADMIN" as const,
      nextStatus: "ACTIVE" as const,
    };
    expect(wouldRemoveLastActiveSuperAdmin({ ...base, otherActiveSuperAdminCount: 0 })).toBe(true);
    expect(wouldRemoveLastActiveSuperAdmin({ ...base, otherActiveSuperAdminCount: 1 })).toBe(false);
    expect(wouldRemoveLastActiveSuperAdmin({ ...base, nextRole: "SUPER_ADMIN", nextStatus: "SUSPENDED", otherActiveSuperAdminCount: 0 })).toBe(true);
    expect(wouldRemoveLastActiveSuperAdmin({ ...base, currentStatus: "SUSPENDED", otherActiveSuperAdminCount: 0 })).toBe(false);
  });
});
