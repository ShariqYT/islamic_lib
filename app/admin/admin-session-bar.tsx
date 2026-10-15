import Link from "next/link";
import { connection } from "next/server";
import { auth } from "@/auth";
import { AuthSignOutButton } from "@/app/ui/auth-sign-out-button";
import { hasAdminAccess } from "@/lib/auth/permissions";

export async function AdminSessionBar() {
  await connection();
  const session = await auth();
  if (!session?.user?.id || !hasAdminAccess(session.user.role)) return null;

  return (
    <div className="admin-session-bar page-width">
      <div className="admin-session-identity"><span>ADMIN WORKSPACE</span><strong>{session.user.name || session.user.email}</strong></div>
      <div className="admin-session-actions">
        <Link className="button button-outline" href="/admin">Dashboard</Link>
        <AuthSignOutButton className="button button-dark admin-signout" redirectTo="/admin/login" />
      </div>
    </div>
  );
}
