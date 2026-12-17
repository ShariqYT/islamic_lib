"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Bell, BellRing, ChevronDown, Compass, FileCheck, History, Library, LoaderCircle, LogOut, PanelsTopLeft, Settings2, ShieldCheck, UploadCloud } from "lucide-react";
import { hasAdminAccess, hasPermission } from "@/lib/auth/permissions";
import type { UserRole } from "@/models/user";
import { UserAvatar } from "@/app/ui/user-avatar";
import { useHydrated } from "@/app/ui/use-hydrated";
import { useI18n } from "@/app/ui/i18n";
import { fill } from "@/lib/i18n/fill";
import { showToast } from "@/app/ui/toast-viewport";

export function HeaderAuthActions() {
  const pathname = usePathname();
  const { t } = useI18n();
  const h = t.header;
  const previousPath = useRef(pathname);
  const { data: session, status: sessionStatus, update } = useSession();
  // The session request can finish before this streamed boundary hydrates; treat it as loading until hydration completes.
  const hydrated = useHydrated();
  const status = hydrated ? sessionStatus : "loading";
  const [unread, setUnread] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const role = session?.user?.role;
  const canUseLibrary = role ? hasPermission(role, "library:manage-own") : false;
  const canReadNotifications = role ? hasPermission(role, "account:manage-own") : false;

  useEffect(() => {
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    void update();
  }, [pathname, update]);

  useEffect(() => {
    const refresh = () => { void update(); };
    window.addEventListener("islamiclib:session-changed", refresh);
    return () => window.removeEventListener("islamiclib:session-changed", refresh);
  }, [update]);

  useEffect(() => {
    if (status !== "authenticated" || !canReadNotifications) return;
    let controller: AbortController | null = null;
    const refresh = () => {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      void fetch("/api/notifications?page=1&limit=1", { cache: "no-store", signal: current.signal })
        .then(async (response) => {
          if (!response.ok) return;
          const result: { unread?: number } = await response.json();
          if (!current.signal.aborted) setUnread(Math.max(0, result.unread ?? 0));
        })
        .catch(() => undefined);
    };
    refresh();
    window.addEventListener("islamiclib:notifications-changed", refresh);
    window.addEventListener("islamiclib:return-visible", refresh);
    return () => {
      controller?.abort();
      window.removeEventListener("islamiclib:notifications-changed", refresh);
      window.removeEventListener("islamiclib:return-visible", refresh);
    };
  }, [status, canReadNotifications, pathname]);

  if (status === "loading") {
    return <span className="header-auth-placeholder" aria-hidden="true"><span className="ui-skeleton" /></span>;
  }

  if (status !== "authenticated" || !session?.user || !role) {
    return <>
      <Link prefetch={false} className="header-signin" href="/login"><span className="label-full">{t.common.signIn}</span><span className="label-short" aria-hidden="true">{t.common.signInShort}</span></Link>
      <Link prefetch={false} className="header-cta" href="/register">{t.common.joinLibrary}</Link>
    </>;
  }

  const name = session.user.name || session.user.email || "Your account";
  const firstName = name.split(/\s+/u)[0];
  const canOpenAdmin = hasAdminAccess(role);
  const canOpenStudio = hasPermission(role, "creator:manage-own");
  const canSubmit = hasPermission(role, "submission:create");

  const currentPage = (href: string) => pathname === href || pathname.startsWith(`${href}/`) ? "page" as const : undefined;

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut({ redirectTo: pathname.startsWith("/admin") ? "/admin/login" : "/" });
    } catch {
      setSigningOut(false);
      showToast("Could not sign out. Please try again.", "error");
    }
  }

  return (
    <>
      {canOpenAdmin ? <Link prefetch={false} className="header-signin header-admin-link" href="/admin" aria-current={currentPage("/admin")}><ShieldCheck size={15} aria-hidden="true" /> {h.admin}</Link> : null}
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild>
          <button className="profile-trigger" type="button" aria-label={`${fill(h.accountMenu, { name })}${unread ? `, ${fill(h.unread, { count: unread })}` : ""}`}>
            <UserAvatar className="profile-trigger-avatar" src={session.user.image} name={session.user.name} email={session.user.email} />
            <span className="profile-trigger-name">{firstName}</span>
            <ChevronDown className="profile-trigger-chevron" size={15} aria-hidden="true" />
            {unread > 0 ? <span className="profile-trigger-dot" aria-hidden="true" /> : null}
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content className="ui-menu profile-menu" align="end" sideOffset={10} collisionPadding={12}>
            <div className="profile-menu-header">
              <UserAvatar size="lg" src={session.user.image} name={session.user.name} email={session.user.email} />
              <div className="profile-menu-identity">
                <strong>{name}</strong>
                {session.user.email ? <span>{session.user.email}</span> : null}
                <span className="ui-badge" data-tone={canOpenAdmin ? "primary" : canOpenStudio ? "accent" : undefined}>{h.roles[role as UserRole]}</span>
              </div>
            </div>
            <DropdownMenu.Separator className="ui-menu-separator" />
            {canUseLibrary ? <DropdownMenu.Group>
              <DropdownMenu.Label className="ui-menu-label">{h.listening}</DropdownMenu.Label>
              <DropdownMenu.Item className="ui-menu-item" asChild><Link prefetch={false} href="/library" aria-current={currentPage("/library")}><Library size={16} aria-hidden="true" /> {t.nav.myLibrary}</Link></DropdownMenu.Item>
              <DropdownMenu.Item className="ui-menu-item" asChild><Link prefetch={false} href="/recommendations" aria-current={currentPage("/recommendations")}><Compass size={16} aria-hidden="true" /> {h.forYou}</Link></DropdownMenu.Item>
              <DropdownMenu.Item className="ui-menu-item" asChild><Link prefetch={false} href="/history" aria-current={currentPage("/history")}><History size={16} aria-hidden="true" /> {h.history}</Link></DropdownMenu.Item>
            </DropdownMenu.Group> : null}
            <DropdownMenu.Item className="ui-menu-item" asChild>
              <Link prefetch={false} href="/notifications" aria-current={currentPage("/notifications")}><Bell size={16} aria-hidden="true" /> {h.notifications}{unread > 0 ? <span className="ui-menu-badge" aria-label={`${unread} unread`}>{unread > 99 ? "99+" : unread}</span> : null}</Link>
            </DropdownMenu.Item>
            <DropdownMenu.Item className="ui-menu-item" asChild><Link prefetch={false} href="/reminders" aria-current={currentPage("/reminders")}><BellRing size={16} aria-hidden="true" /> {h.reminders}</Link></DropdownMenu.Item>
            {canSubmit || canOpenStudio ? <>
              <DropdownMenu.Separator className="ui-menu-separator" />
              <DropdownMenu.Group>
                <DropdownMenu.Label className="ui-menu-label">{h.create}</DropdownMenu.Label>
                {canSubmit ? <DropdownMenu.Item className="ui-menu-item" asChild><Link prefetch={false} href="/upload" aria-current={currentPage("/upload")}><UploadCloud size={16} aria-hidden="true" /> {h.submit}</Link></DropdownMenu.Item> : null}
                {canSubmit ? <DropdownMenu.Item className="ui-menu-item" asChild><Link prefetch={false} href="/my-submissions" aria-current={currentPage("/my-submissions")}><FileCheck size={16} aria-hidden="true" /> {h.mySubmissions}</Link></DropdownMenu.Item> : null}
                {canOpenStudio ? <DropdownMenu.Item className="ui-menu-item" asChild><Link prefetch={false} href="/creator" aria-current={currentPage("/creator")}><PanelsTopLeft size={16} aria-hidden="true" /> {h.studio}</Link></DropdownMenu.Item> : null}
              </DropdownMenu.Group>
            </> : null}
            <DropdownMenu.Separator className="ui-menu-separator" />
            {canOpenAdmin ? <DropdownMenu.Item className="ui-menu-item" asChild><Link prefetch={false} href="/admin" aria-current={currentPage("/admin")}><ShieldCheck size={16} aria-hidden="true" /> {t.nav.adminWorkspace}</Link></DropdownMenu.Item> : null}
            <DropdownMenu.Item className="ui-menu-item" asChild><Link prefetch={false} href="/settings" aria-current={currentPage("/settings")}><Settings2 size={16} aria-hidden="true" /> {h.settings}</Link></DropdownMenu.Item>
            <DropdownMenu.Separator className="ui-menu-separator" />
            <DropdownMenu.Item className="ui-menu-item ui-menu-item-danger" disabled={signingOut} onSelect={(event) => { event.preventDefault(); void handleSignOut(); }}>
              {signingOut ? <LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> : <LogOut size={16} aria-hidden="true" />} {signingOut ? h.signingOut : h.signOut}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </>
  );
}
