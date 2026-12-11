"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Refresh only when a user returns to a previously hidden tab; never poll. */
export function RefreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    let hidden = document.visibilityState === "hidden";
    const onVisibility = () => {
      if (document.visibilityState === "hidden") { hidden = true; return; }
      if (!hidden) return;
      hidden = false;
      window.dispatchEvent(new Event("islamiclib:return-visible"));
      router.refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [router]);
  return null;
}
