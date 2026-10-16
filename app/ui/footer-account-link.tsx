"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useHydrated } from "@/app/ui/use-hydrated";

/** "Sign in" for visitors, a way back to the library once someone is signed in. */
export function FooterAccountLink() {
  const { status } = useSession();
  // Match the server render until hydration finishes, then follow the live session.
  const hydrated = useHydrated();
  if (hydrated && status === "authenticated") return <Link href="/library">Your library</Link>;
  return <Link href="/login">Sign in</Link>;
}
