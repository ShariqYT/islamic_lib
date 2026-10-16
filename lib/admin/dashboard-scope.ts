import { hasPermission } from "@/lib/auth/permissions";
import type { UserRole } from "@/models/user";

/** Which administration dashboard sections a role may see. Each section mirrors an existing route permission. */
export type AdminDashboardScope = {
  listening: boolean;
  catalog: boolean;
  accounts: boolean;
  creators: boolean;
  submissions: boolean;
  rights: boolean;
  audit: boolean;
};

export function adminDashboardScope(role: UserRole): AdminDashboardScope {
  return {
    listening: hasPermission(role, "catalog:manage"),
    catalog: hasPermission(role, "catalog:manage"),
    accounts: hasPermission(role, "users:manage"),
    creators: hasPermission(role, "users:manage"),
    submissions: hasPermission(role, "submission:review"),
    rights: hasPermission(role, "copyright:review"),
    audit: hasPermission(role, "audit:read"),
  };
}
