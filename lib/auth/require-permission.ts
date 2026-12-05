import "server-only";
import { auth } from "@/auth";
import { isSameOriginRequest } from "@/lib/auth/same-origin";
import { hasPermission, type Permission } from "@/lib/auth/permissions";
import type { UserRole } from "@/models/user";
import { resolveNativeAccessToken } from "@/lib/native-auth/service";
import { nativeClientPermissions } from "@/lib/native-auth/pkce";

export class AccessDeniedError extends Error {
  constructor(readonly status: 401 | 403) {
    super(status === 401 ? "Authentication required." : "Permission denied.");
    this.name = "AccessDeniedError";
  }
}

export async function requirePermission(
  permission: Permission,
  request?: Request,
): Promise<{
  id: string;
  role: UserRole;
}> {
  const authorization = request?.headers.get("authorization") ?? "";
  const bearer = /^Bearer ([A-Za-z0-9_-]{32,})$/.exec(authorization)?.[1];
  if (
    request &&
    !["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase()) &&
    !bearer &&
    !isSameOriginRequest(request)
  ) {
    throw new AccessDeniedError(403);
  }
  if (bearer) {
    const nativeUser = await resolveNativeAccessToken(bearer);
    if (!nativeUser) throw new AccessDeniedError(401);
    if (
      !nativeClientPermissions.includes(
        permission as (typeof nativeClientPermissions)[number],
      )
    )
      throw new AccessDeniedError(403);
    if (!hasPermission(nativeUser.role, permission))
      throw new AccessDeniedError(403);
    return nativeUser;
  }
  const session = await auth();
  if (!session?.user?.id || !session.user.role)
    throw new AccessDeniedError(401);
  if (!hasPermission(session.user.role, permission))
    throw new AccessDeniedError(403);
  return { id: session.user.id, role: session.user.role };
}
