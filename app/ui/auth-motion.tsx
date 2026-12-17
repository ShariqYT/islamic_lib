"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";

/** Animate local link navigation without touching form submissions or external sign-in. */
export function AuthMotion({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // App Router can reuse this client component between pages. A fresh instance
  // per path prevents the previous page’s exit state hiding the next page.
  return <AuthMotionPage key={pathname}>{children}</AuthMotionPage>;
}

function AuthMotionPage({ children }: { children: ReactNode }) {
  const router = useRouter();
  const timer = useRef<number | undefined>(undefined);
  const leaving = useRef(false);
  const [exiting, setExiting] = useState(false);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function onClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest<HTMLAnchorElement>('a[href]');
    if (!link || link.target && link.target !== "_self" || link.hasAttribute("download")) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || (url.pathname === window.location.pathname && url.search === window.location.search)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    event.preventDefault();
    if (leaving.current) return;
    leaving.current = true;
    setExiting(true);
    timer.current = window.setTimeout(() => router.push(`${url.pathname}${url.search}${url.hash}`), 220);
  }
  return <div className="auth-motion" data-exiting={exiting ? "true" : undefined} onClickCapture={onClickCapture}>{children}</div>;
}
