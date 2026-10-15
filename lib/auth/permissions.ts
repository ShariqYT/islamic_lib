import type { UserRole } from "@/models/user";

export const permissions = [
  "catalog:read",
  "account:manage-own",
  "library:manage-own",
  "submission:create",
  "submission:read-own",
  "submission:review",
  "copyright:review",
  "creator:manage-own",
  "catalog:manage",
  "users:manage",
  "users:manage-roles",
  "audit:read",
  "settings:manage",
] as const;

export type Permission = (typeof permissions)[number];

const grants: Record<UserRole, readonly Permission[]> = {
  USER: ["catalog:read", "account:manage-own", "library:manage-own", "submission:create", "submission:read-own"],
  CREATOR: ["catalog:read", "account:manage-own", "library:manage-own", "submission:create", "submission:read-own", "creator:manage-own"],
  MODERATOR: ["catalog:read", "account:manage-own", "submission:review", "copyright:review"],
  ADMIN: ["catalog:read", "account:manage-own", "submission:review", "copyright:review", "catalog:manage", "users:manage", "audit:read"],
  SUPER_ADMIN: [...permissions],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return grants[role].includes(permission);
}

export function hasAdminAccess(role: UserRole): boolean {
  return hasPermission(role, "catalog:manage") ||
    hasPermission(role, "submission:review") ||
    hasPermission(role, "copyright:review");
}
