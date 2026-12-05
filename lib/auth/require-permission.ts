import "server-only";
import { auth } from "@/auth";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { hasPermission, type Permission } from "@/lib/auth/permissions";
import type { UserRole } from "@/models/user";

export class AccessDeniedError extends Error {
  constructor(readonly status: 401 | 403) {
    super(status === 401 ? "Authentication required." : "Permission denied.");
    this.name = "AccessDeniedError";
  }
}

export async function requirePermission(permission: Permission, request?: Request): Promise<{
  id: string;
  role: UserRole;
}> {
  if (request && !["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase()) && !isSameOriginRequest(request)) {
    throw new AccessDeniedError(403);
  }
  const session = await auth();
  if (!session?.user?.id || !session.user.role) throw new AccessDeniedError(401);
  if (!hasPermission(session.user.role, permission)) throw new AccessDeniedError(403);
  return { id: session.user.id, role: session.user.role };
}
