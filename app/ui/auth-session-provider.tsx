"use client";

import type { ReactNode } from "react";
import { SessionProvider } from "next-auth/react";

/** One client session for the header, account menus, and the persistent player. */
export function AuthSessionProvider({ children }: { children: ReactNode }) {
  // Authentication is checked server-side on protected requests. Avoid idle
  // polling and focus-triggered session requests in every open tab.
  return <SessionProvider refetchInterval={0} refetchOnWindowFocus={false}>{children}</SessionProvider>;
}
