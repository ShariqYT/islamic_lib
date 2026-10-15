"use client";

import { signOut } from "next-auth/react";
import type { ReactNode } from "react";

export function AuthSignOutButton({ className, redirectTo = "/", children = "Sign out" }: {
  className: string;
  redirectTo?: string;
  children?: ReactNode;
}) {
  return (
    <button className={className} type="button" onClick={() => { void signOut({ redirectTo }); }}>
      {children}
    </button>
  );
}
