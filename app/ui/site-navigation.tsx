"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { Compass, Disc3, Menu, Music2, Search, X } from "lucide-react";
import { useHydrated } from "@/app/ui/use-hydrated";

const links = [
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/trending", label: "Trending", icon: Music2 },
  { href: "/new-releases", label: "New releases", icon: Disc3 },
  { href: "/search", label: "Search", icon: Search },
];

export function SiteNavigation() {
  const pathname = usePathname();
  const { status } = useSession();
  // The session can resolve before this streamed boundary hydrates, so only trust it after hydration.
  const hydrated = useHydrated();
  const authStatus = hydrated ? status : "loading";
  const [openPathname, setOpenPathname] = useState<string | null>(null);
  const open = openPathname === pathname;

  return <div className={`site-navigation${open ? " is-open" : ""}`}>
    <nav className="main-nav" aria-label="Main navigation">
      <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>Discover</Link>
      {links.filter((link) => link.href !== "/search").map(({ href, label }) => <Link href={href} key={href} aria-current={pathname === href ? "page" : undefined}>{label}</Link>)}
      {authStatus === "authenticated" ? <Link className="mobile-nav-library" href="/library">My library</Link> : null}
      {authStatus === "unauthenticated" ? <Link className="mobile-nav-join" href="/login">Sign in</Link> : null}
    </nav>
    <button className="nav-toggle" type="button" aria-label={open ? "Close navigation menu" : "Open navigation menu"} aria-expanded={open} onClick={() => setOpenPathname(open ? null : pathname)}>
      {open ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
    </button>
  </div>;
}
