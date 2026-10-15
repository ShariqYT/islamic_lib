import type { UserRole } from "@/models/user";

export function canManageUserRole(actorRole: UserRole, targetRole: UserRole) {
  return actorRole === "SUPER_ADMIN" ||
    (actorRole === "ADMIN" && targetRole !== "ADMIN" && targetRole !== "SUPER_ADMIN");
}

export function wouldRemoveLastActiveSuperAdmin(input: {
  currentRole: UserRole;
  currentStatus: "ACTIVE" | "SUSPENDED";
  nextRole: UserRole;
  nextStatus: "ACTIVE" | "SUSPENDED";
  otherActiveSuperAdminCount: number;
}) {
  return input.currentRole === "SUPER_ADMIN" &&
    input.currentStatus === "ACTIVE" &&
    (input.nextRole !== "SUPER_ADMIN" || input.nextStatus !== "ACTIVE") &&
    input.otherActiveSuperAdminCount < 1;
}
