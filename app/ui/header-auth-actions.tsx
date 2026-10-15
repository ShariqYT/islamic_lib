"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useSession } from "next-auth/react";

export function HeaderAuthActions() {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const { data: session, status, update } = useSession();

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    void update();
  }, [pathname, update]);

  if (status === "authenticated") {
    const role = session.user.role;
    const canOpenAdmin = role === "MODERATOR" || role === "ADMIN" || role === "SUPER_ADMIN";
    return <>
      {canOpenAdmin ? <Link className="header-signin header-admin-link" href="/admin">Admin</Link> : null}
      <Link className="header-signin" href="/library">My library</Link>
    </>;
  }

  return <>
    <Link className="header-signin" href="/login">Sign in</Link>
    <Link className="header-cta" href="/register">Join the library</Link>
  </>;
}
