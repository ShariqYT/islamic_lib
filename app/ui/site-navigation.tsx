"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { useSession } from "next-auth/react";
import { BellRing, BookOpen, Compass, Disc3, Flame, Library, ListMusic, LogIn, Menu, Mic2, Moon, Radio, Search, ShieldCheck, Sparkles, UserPlus, X } from "lucide-react";
import { useHydrated } from "@/app/ui/use-hydrated";
import { hasAdminAccess, hasPermission } from "@/lib/auth/permissions";
import { InstallAppButton } from "@/app/ui/install-app";

/** Shown in the desktop bar and as the first tiles of the mobile menu. */
const primaryLinks = [
  { href: "/", label: "Discover", icon: Sparkles, hint: "Highlights" },
  { href: "/explore", label: "Explore", icon: Compass, hint: "All nasheeds" },
  { href: "/trending", label: "Trending", icon: Flame, hint: "Popular now" },
  { href: "/new-releases", label: "New releases", icon: Disc3, hint: "Just added" },
  { href: "/quran", label: "Qur'an", icon: BookOpen, hint: "Read & listen" },
];

/** Extra destinations only the mobile menu has room for. */
const secondaryLinks = [
  { href: "/search", label: "Search", icon: Search, hint: "Find anything" },
  { href: "/stations", label: "Stations", icon: Radio, hint: "Calm, sleep, focus" },
  { href: "/creators", label: "Creators", icon: Mic2, hint: "Verified voices" },
  { href: "/playlists", label: "Playlists", icon: ListMusic, hint: "Community picks" },
  { href: "/reminders", label: "Reminders", icon: BellRing, hint: "Prayer & dhikr" },
  { href: "/ramadan", label: "Ramadan", icon: Moon, hint: "Hijri dates & iftar" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteNavigation() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  // The session can resolve before this streamed boundary hydrates, so only trust it after hydration.
  const hydrated = useHydrated();
  const authStatus = hydrated ? status : "loading";
  const role = session?.user?.role;
  const canUseLibrary = role ? hasPermission(role, "library:manage-own") : false;
  const canOpenAdmin = role ? hasAdminAccess(role) : false;
  const [openPathname, setOpenPathname] = useState<string | null>(null);
  const open = openPathname === pathname;
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    panel?.querySelector<HTMLAnchorElement>("a")?.focus({ preventScroll: true });
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenPathname(null);
        toggleRef.current?.focus();
      }
    }
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (panel?.contains(target) || toggleRef.current?.contains(target)) return;
      setOpenPathname(null);
    }
    const closeOnDesktop = window.matchMedia("(min-width: 761px)");
    const onBreakpoint = () => { if (closeOnDesktop.matches) setOpenPathname(null); };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    closeOnDesktop.addEventListener("change", onBreakpoint);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      closeOnDesktop.removeEventListener("change", onBreakpoint);
    };
  }, [open]);

  return <div className={`site-navigation${open ? " is-open" : ""}`}>
    <nav className="main-nav" aria-label="Main navigation">
      {primaryLinks.map(({ href, label }) => <Link href={href} key={href} aria-current={isActive(pathname, href) ? "page" : undefined}>{label}</Link>)}
    </nav>
    <button
      ref={toggleRef}
      className="nav-toggle"
      type="button"
      aria-label={open ? "Close navigation menu" : "Open navigation menu"}
      aria-expanded={open}
      aria-controls={panelId}
      onClick={() => setOpenPathname(open ? null : pathname)}
    >
      <span className="nav-toggle-icon" data-open={open ? "true" : undefined} aria-hidden="true">
        {open ? <X size={19} /> : <Menu size={19} />}
      </span>
    </button>
    <div ref={panelRef} id={panelId} className="mobile-nav-panel" data-state={open ? "open" : "closed"} hidden={!open}>
      <nav aria-label="Mobile navigation">
        <p className="mobile-nav-heading">Listen</p>
        <ul className="mobile-nav-grid">
          {[...primaryLinks, ...secondaryLinks].map(({ href, label, icon: Icon, hint }, index) => <li key={href} style={{ "--nav-index": index } as CSSProperties}>
            <Link href={href} aria-current={isActive(pathname, href) ? "page" : undefined} onClick={() => setOpenPathname(null)}>
              <span className="mobile-nav-icon" aria-hidden="true"><Icon size={18} /></span>
              <span className="mobile-nav-copy"><strong>{label}</strong><small>{hint}</small></span>
            </Link>
          </li>)}
        </ul>
        {authStatus === "unauthenticated" ? <div className="mobile-nav-account">
          <p>Sign in to listen, save favourites and keep your queue on every device.</p>
          <div>
            <Link className="ui-btn ui-btn-secondary" href="/register" onClick={() => setOpenPathname(null)}><UserPlus size={16} aria-hidden="true" /> Create account</Link>
            <Link className="ui-btn" href={`/login?callbackUrl=${encodeURIComponent(pathname || "/")}`} onClick={() => setOpenPathname(null)}><LogIn size={16} aria-hidden="true" /> Sign in</Link>
          </div>
        </div> : null}
        {authStatus === "authenticated" && (canUseLibrary || canOpenAdmin) ? <div className="mobile-nav-account mobile-nav-account-compact">
          {canUseLibrary ? <Link className="ui-btn ui-btn-secondary" href="/library" onClick={() => setOpenPathname(null)}><Library size={16} aria-hidden="true" /> My library</Link> : null}
          {/* The header's Admin pill is hidden on phones to keep the bar on one line, so staff reach it here. */}
          {canOpenAdmin ? <Link className="ui-btn ui-btn-secondary" href="/admin" onClick={() => setOpenPathname(null)}><ShieldCheck size={16} aria-hidden="true" /> Admin workspace</Link> : null}
        </div> : null}
        <div className="mobile-nav-install"><InstallAppButton className="ui-btn ui-btn-ghost ui-btn-sm" /></div>
      </nav>
    </div>
  </div>;
}
