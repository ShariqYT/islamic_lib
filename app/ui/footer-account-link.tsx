"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useI18n } from "@/app/ui/i18n";

/** "Sign in" for visitors, a way back to the library once someone is signed in. */
export function FooterAccountLink() {
  const { status } = useSession();
  const { t } = useI18n();
  // Match the server render until hydration finishes, then follow the live session.
  const hydrated = useHydrated();
  if (hydrated && status === "authenticated") return <Link prefetch={false} href="/library">{t.footer.yourLibrary}</Link>;
  return <Link prefetch={false} href="/login">{t.footer.signIn}</Link>;
}
