"use client";

import Link from "next/link";
import * as Collapsible from "@radix-ui/react-collapsible";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { useSession } from "next-auth/react";
import { BellRing, BookOpen, Compass, Disc3, Flame, Library, ListMusic, LogIn, Menu, Mic2, Moon, Radio, Search, ShieldCheck, Sparkles, UserPlus, X } from "lucide-react";
import { useHydrated } from "@/app/ui/use-hydrated";
import { hasAdminAccess, hasPermission } from "@/lib/auth/permissions";
import { InstallAppButton } from "@/app/ui/install-app";
import { LanguageSwitcher } from "@/app/ui/language-switcher";
import { useI18n } from "@/app/ui/i18n";

/** Shown in the desktop bar and as the first tiles of the mobile menu. */
const primaryLinks = [
  { href: "/", key: "discover", icon: Sparkles },
  { href: "/explore", key: "explore", icon: Compass },
  { href: "/trending", key: "trending", icon: Flame },
  { href: "/new-releases", key: "newReleases", icon: Disc3 },
  { href: "/quran", key: "quran", icon: BookOpen },
] as const;

/** Extra destinations only the mobile menu has room for. */
const secondaryLinks = [
  { href: "/search", key: "search", icon: Search },
  { href: "/stations", key: "stations", icon: Radio },
  { href: "/creators", key: "creators", icon: Mic2 },
  { href: "/playlists", key: "playlists", icon: ListMusic },
  { href: "/reminders", key: "reminders", icon: BellRing },
  { href: "/ramadan", key: "ramadan", icon: Moon },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteNavigation() {
  const pathname = usePathname();
  const { t } = useI18n();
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
      if (panel?.contains(target) || toggleRef.current?.contains(target) || (target instanceof Element && target.closest("[data-radix-popper-content-wrapper]"))) return;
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

  return <Collapsible.Root open={open} onOpenChange={(next) => setOpenPathname(next ? pathname : null)} className={`site-navigation${open ? " is-open" : ""}`}>
    <nav className="main-nav" aria-label={t.nav.main}>
      {primaryLinks.map(({ href, key }) => <Link href={href} key={href} aria-current={isActive(pathname, href) ? "page" : undefined}>{t.nav[key]}</Link>)}
      <Link href="/prayer-guide" aria-current={isActive(pathname, "/prayer-guide") ? "page" : undefined}>Prayer</Link>
      <Link href="/dua" aria-current={isActive(pathname, "/dua") ? "page" : undefined}>Dua</Link>
    </nav>
    <Collapsible.Trigger asChild><button
      ref={toggleRef}
      className="nav-toggle"
      type="button"
      aria-label={open ? t.nav.closeMenu : t.nav.openMenu}
      aria-expanded={open}
      aria-controls={panelId}
    >
      <span className="nav-toggle-icon" data-open={open ? "true" : undefined} aria-hidden="true">
        {open ? <X size={19} /> : <Menu size={19} />}
      </span>
    </button></Collapsible.Trigger>
    <Collapsible.Content forceMount asChild><div ref={panelRef} id={panelId} className="mobile-nav-panel" data-state={open ? "open" : "closed"} hidden={!open}>
      <nav aria-label={t.nav.mobile}>
        <p className="mobile-nav-heading">{t.nav.listen}</p>
        <Link className="mobile-worship-link" href="/prayer-guide">Prayer / Namaz guide ↗</Link>
        <Link className="mobile-worship-link" href="/dua">Dua & daily reflection ↗</Link>
        <ul className="mobile-nav-grid">
          {[...primaryLinks, ...secondaryLinks].map(({ href, key, icon: Icon }, index) => <li key={href} style={{ "--nav-index": index } as CSSProperties}>
            <Link href={href} aria-current={isActive(pathname, href) ? "page" : undefined} onClick={() => setOpenPathname(null)}>
              <span className="mobile-nav-icon" aria-hidden="true"><Icon size={18} /></span>
              <span className="mobile-nav-copy"><strong>{t.nav[key]}</strong><small>{t.nav.hints[key]}</small></span>
            </Link>
          </li>)}
        </ul>
        {authStatus === "unauthenticated" ? <div className="mobile-nav-account">
          <p>{t.nav.guestPrompt}</p>
          <div>
            <Link className="ui-btn ui-btn-secondary" href="/register" onClick={() => setOpenPathname(null)}><UserPlus size={16} aria-hidden="true" /> {t.common.createAccount}</Link>
            <Link className="ui-btn" href={`/login?callbackUrl=${encodeURIComponent(pathname || "/")}`} onClick={() => setOpenPathname(null)}><LogIn size={16} aria-hidden="true" /> {t.common.signIn}</Link>
          </div>
        </div> : null}
        {authStatus === "authenticated" && (canUseLibrary || canOpenAdmin) ? <div className="mobile-nav-account mobile-nav-account-compact">
          {canUseLibrary ? <Link className="ui-btn ui-btn-secondary" href="/library" onClick={() => setOpenPathname(null)}><Library size={16} aria-hidden="true" /> {t.nav.myLibrary}</Link> : null}
          {/* The header's Admin pill is hidden on phones to keep the bar on one line, so staff reach it here. */}
          {canOpenAdmin ? <Link className="ui-btn ui-btn-secondary" href="/admin" onClick={() => setOpenPathname(null)}><ShieldCheck size={16} aria-hidden="true" /> {t.nav.adminWorkspace}</Link> : null}
        </div> : null}
        <div className="mobile-nav-language"><LanguageSwitcher variant="inline" /></div>
        <div className="mobile-nav-install"><InstallAppButton className="ui-btn ui-btn-ghost ui-btn-sm" label={t.nav.installApp} /></div>
      </nav>
    </div></Collapsible.Content>
  </Collapsible.Root>;
}
