"use client";

import type { ReactNode } from "react";
import { SessionProvider } from "next-auth/react";

/** One client session for the header, account menus, and the persistent player. */
export function AuthSessionProvider({ children }: { children: ReactNode }) {
  return <SessionProvider>{children}</SessionProvider>;
}
