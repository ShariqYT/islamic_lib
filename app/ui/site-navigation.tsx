"use client";

import Link from "next/link";
import * as Collapsible from "@radix-ui/react-collapsible";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { useSession } from "next-auth/react";
import { BellRing, BookOpen, ChevronDown, Compass, Copyright, Disc3, FileText, Flame, Info, Library, ListMusic, LogIn, Menu, MessageSquare, Mic2, Moon, PartyPopper, Radio, Search, ShieldCheck, Smartphone, UploadCloud, UserPlus, X } from "lucide-react";
import { useHydrated } from "@/app/ui/use-hydrated";
import { morphSurface } from "@/app/ui/morph-surface";
import { hasAdminAccess, hasPermission } from "@/lib/auth/permissions";
import { InstallAppButton } from "@/app/ui/install-app";
import { useI18n } from "@/app/ui/i18n";
import { isNavigationPathActive } from "@/lib/navigation/path";

/** Shown in the desktop bar and as the first tiles of the mobile menu. */
const primaryLinks = [
  { href: "/", key: "discover", icon: Compass },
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
  return isNavigationPathActive(pathname, href);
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
  const [moreOpen, setMoreOpen] = useState(false);
  const moreCloseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const moreOpenedByHover = useRef(false);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);
  const morePanelRef = useRef<HTMLDivElement>(null);
  function closeMore() {
    morphSurface("more", moreTriggerRef.current, morePanelRef.current, true);
    setMoreOpen(false);
  }
  function cancelMoreClose() { clearTimeout(moreCloseTimer.current); }
  function openMoreOnHover(event: React.PointerEvent) {
    if (event.pointerType !== "mouse") return;
    cancelMoreClose();
    if (!moreOpen) moreOpenedByHover.current = true;
    setMoreOpen(true);
  }
  function closeMoreAfterHover(event: React.PointerEvent) {
    if (event.pointerType !== "mouse") return;
    cancelMoreClose();
    moreCloseTimer.current = setTimeout(closeMore, 220);
  }
  useEffect(() => () => clearTimeout(moreCloseTimer.current), []);
  const [openPathname, setOpenPathname] = useState<string | null>(null);
  const open = openPathname === pathname;
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const publicLinkGroups = [
    {
      title: t.footer.discover,
      links: [
        { href: "/", label: t.nav.discover, icon: Compass },
        { href: "/explore", label: t.footer.allRecordings, icon: Compass },
        { href: "/trending", label: t.footer.trending, icon: Flame },
        { href: "/new-releases", label: t.footer.newReleases, icon: Disc3 },
        { href: "/search", label: t.nav.search, icon: Search },
        { href: "/stations", label: t.footer.stations, icon: Radio },
        { href: "/playlists", label: t.footer.playlists, icon: ListMusic },
        { href: "/quran", label: t.footer.quran, icon: BookOpen },
        { href: "/prayer-guide", label: t.routes.prayerGuide, icon: BookOpen },
        { href: "/dua", label: t.routes.dua, icon: Moon },
      ],
    },
    {
      title: t.footer.community,
      links: [
        { href: "/creators", label: t.footer.creators, icon: Mic2 },
        { href: "/upload", label: t.footer.submit, icon: UploadCloud },
        { href: "/reminders", label: t.footer.reminders, icon: BellRing },
        { href: "/ramadan", label: t.footer.ramadan, icon: Moon },
        { href: "/ramadan#ramadan-shelf-eid", activeHref: "/ramadan", label: t.nav.eid, icon: PartyPopper },
        { href: "/app", label: t.footer.getApp, icon: Smartphone },
      ],
    },
    {
      title: t.footer.information,
      links: [
        { href: "/about", label: t.footer.purpose, icon: Info },
        { href: "/copyright", label: t.footer.copyright, icon: Copyright },
        { href: "/feedback", label: t.footer.feedback, icon: MessageSquare },
        { href: "/copyright/report", label: t.footer.report, icon: ShieldCheck },
        { href: "/privacy", label: t.footer.privacy, icon: ShieldCheck },
        { href: "/terms", label: t.footer.terms, icon: FileText },
      ],
    },
  ];
  // Split the long discovery column so the desktop directory stays compact.
  const desktopLinkGroups = [
    { title: t.footer.discover, links: publicLinkGroups[0].links.slice(0, 5) },
    { title: t.nav.listen, links: publicLinkGroups[0].links.slice(5) },
    publicLinkGroups[1],
    publicLinkGroups[2],
  ];
  const mobileExtraGroups = [
    {
      title: t.footer.community,
      links: publicLinkGroups[1].links.filter(({ href }) => href === "/upload" || href === "/app" || href.includes("#")),
    },
    { title: t.footer.information, links: publicLinkGroups[2].links },
  ];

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
    const closeOnDesktop = window.matchMedia("(min-width: 1025px)");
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
      {primaryLinks.map(({ href, key }) => <Link prefetch={false} href={href} key={href} aria-current={isActive(pathname, href) ? "page" : undefined}>{t.nav[key]}</Link>)}
      <Link prefetch={false} href="/prayer-guide" aria-current={isActive(pathname, "/prayer-guide") ? "page" : undefined}>{t.routes.prayerGuide}</Link>
      <Link prefetch={false} href="/dua" aria-current={isActive(pathname, "/dua") ? "page" : undefined}>{t.routes.dua}</Link>
      <DropdownMenu.Root modal={false} open={moreOpen} onOpenChange={(next) => { cancelMoreClose(); if (next) { moreOpenedByHover.current = false; setMoreOpen(true); } else closeMore(); }}>
        <DropdownMenu.Trigger asChild>
          <button ref={moreTriggerRef} className="nav-more-trigger" type="button" aria-label={t.nav.moreLinks} onPointerEnter={openMoreOnHover} onPointerLeave={closeMoreAfterHover}>
            <span>{t.nav.more}</span><ChevronDown size={13} aria-hidden="true" />
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content ref={morePanelRef} {...{ onPlaced: () => morphSurface("more", moreTriggerRef.current, morePanelRef.current) }} className="public-nav-menu" align="center" side="bottom" sideOffset={12} collisionPadding={14} aria-label={t.nav.moreLinks} onPointerEnter={openMoreOnHover} onPointerLeave={closeMoreAfterHover} {...{ onOpenAutoFocus: (event: Event) => { if (moreOpenedByHover.current) event.preventDefault(); } }} onCloseAutoFocus={(event) => { if (moreOpenedByHover.current) event.preventDefault(); }}>
            <p className="public-nav-menu-kicker">{t.nav.moreLinks}</p>
            <div className="public-nav-menu-grid">
              {desktopLinkGroups.map((group) => <section className="public-nav-menu-group" key={group.title}>
                <DropdownMenu.Group>
                  <DropdownMenu.Label className="public-nav-menu-title">{group.title}</DropdownMenu.Label>
                  <div className="public-nav-menu-links">
                    {group.links.map(({ href, activeHref, label, icon: Icon }) => <DropdownMenu.Item className="public-nav-menu-item" asChild key={href}>
                      <Link prefetch={false} href={href} aria-current={isActive(pathname, activeHref ?? href) ? "page" : undefined}>
                        <Icon size={15} aria-hidden="true" /><span>{label}</span>
                      </Link>
                    </DropdownMenu.Item>)}
                  </div>
                </DropdownMenu.Group>
              </section>)}
            </div>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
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
    <Collapsible.Content asChild><div ref={panelRef} id={panelId} className="mobile-nav-panel" inert={!open} aria-hidden={!open}>
      <nav aria-label={t.nav.mobile}>
        <p className="mobile-nav-heading">{t.nav.listen}</p>
        <ul className="mobile-nav-grid">
          {[...primaryLinks, ...secondaryLinks].map(({ href, key, icon: Icon }, index) => <li key={href} style={{ "--nav-index": index } as CSSProperties}>
            <Link prefetch={false} href={href} aria-current={isActive(pathname, href) ? "page" : undefined} onClick={() => setOpenPathname(null)}>
              <span className="mobile-nav-icon" aria-hidden="true"><Icon size={18} /></span>
              <span className="mobile-nav-copy"><strong>{key === "ramadan" ? t.footer.ramadan : t.nav[key]}</strong><small>{t.nav.hints[key]}</small></span>
            </Link>
          </li>)}
          {[{ href: "/prayer-guide", label: t.routes.prayerGuide, icon: BookOpen }, { href: "/dua", label: t.routes.dua, icon: Moon }].map(({ href, label, icon: Icon }, index) => <li key={href} style={{ "--nav-index": index + 5 } as CSSProperties}>
            <Link prefetch={false} href={href} aria-current={isActive(pathname, href) ? "page" : undefined} onClick={() => setOpenPathname(null)}>
              <span className="mobile-nav-icon" aria-hidden="true"><Icon size={18} /></span>
              <span className="mobile-nav-copy"><strong>{label}</strong></span>
            </Link>
          </li>)}
        </ul>
        <div className="mobile-nav-extra-groups">
          {mobileExtraGroups.map((group) => <section key={group.title}>
            <p className="mobile-nav-heading">{group.title}</p>
            <div className="mobile-nav-extra-links">
              {group.links.map(({ href, activeHref, label, icon: Icon }) => <Link prefetch={false} key={href} href={href} aria-current={isActive(pathname, activeHref ?? href) ? "page" : undefined} onClick={() => setOpenPathname(null)}>
                <Icon size={15} aria-hidden="true" /><span>{label}</span>
              </Link>)}
            </div>
          </section>)}
        </div>
        {authStatus === "unauthenticated" ? <div className="mobile-nav-account">
          <p>{t.nav.guestPrompt}</p>
          <div>
            <Link prefetch={false} className="ui-btn ui-btn-secondary" href="/register" onClick={() => setOpenPathname(null)}><UserPlus size={16} aria-hidden="true" /> {t.common.createAccount}</Link>
            <Link prefetch={false} className="ui-btn" href={`/login?callbackUrl=${encodeURIComponent(pathname || "/")}`} onClick={() => setOpenPathname(null)}><LogIn size={16} aria-hidden="true" /> {t.common.signIn}</Link>
          </div>
        </div> : null}
        {authStatus === "authenticated" && (canUseLibrary || canOpenAdmin) ? <div className="mobile-nav-account mobile-nav-account-compact">
          {canUseLibrary ? <Link prefetch={false} className="ui-btn ui-btn-secondary" href="/library" onClick={() => setOpenPathname(null)}><Library size={16} aria-hidden="true" /> {t.nav.myLibrary}</Link> : null}
          {/* The header's Admin pill is hidden on phones to keep the bar on one line, so staff reach it here. */}
          {canOpenAdmin ? <Link prefetch={false} className="ui-btn ui-btn-secondary" href="/admin" onClick={() => setOpenPathname(null)}><ShieldCheck size={16} aria-hidden="true" /> {t.nav.adminWorkspace}</Link> : null}
        </div> : null}
        <div className="mobile-nav-install"><InstallAppButton className="ui-btn ui-btn-ghost ui-btn-sm" label={t.nav.installApp} /></div>
      </nav>
    </div></Collapsible.Content>
  </Collapsible.Root>;
}
