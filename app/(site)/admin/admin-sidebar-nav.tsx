"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Bell, BookOpen, Disc3, FileCheck, Flag, History, LayoutDashboard, ListMusic, LoaderCircle, LogOut, MessageSquareWarning, FolderUp, Settings2, ShieldCheck, Users, type LucideIcon } from "lucide-react";
import { activeWorkspaceHref } from "@/lib/navigation/workspace";
import type { UserRole } from "@/models/user";
import { UserAvatar } from "@/app/ui/user-avatar";

export type AdminNavPermissions = { submissions: boolean; rights: boolean; catalog: boolean; users: boolean; audit: boolean; settings: boolean };
type NavLink = { href: string; label: string; icon: LucideIcon; count?: number; visible: boolean };

const roleLabels: Record<UserRole, string> = { USER: "Listener", CREATOR: "Creator", MODERATOR: "Moderator", ADMIN: "Administrator", SUPER_ADMIN: "Super administrator" };

export function AdminNavigationRefresh() {
  const pathname = usePathname();
  const router = useRouter();
  const previousPathname = useRef(pathname);

  useEffect(() => {
    const wasAdminLogin = /\/admin\/login\/?$/.test(previousPathname.current);
    const isAdminPage = /\/admin(?:\/|$)/.test(pathname) && !/\/admin\/login\/?$/.test(pathname);
    previousPathname.current = pathname;
    if (wasAdminLogin && isAdminPage) router.refresh();
  }, [pathname, router]);

  return null;
}

export function AdminSidebarNav({ role, name, email, image, counts, permissions }: {
  role: UserRole;
  name: string;
  email: string;
  image?: string | null;
  counts: { submissions: number; reports: number; creators: number; feedback: number };
  permissions: AdminNavPermissions;
}) {
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const sections: Array<{ title: string; links: NavLink[] }> = [
    { title: "Workspace", links: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard, visible: true },
      { href: "/admin/moderation", label: "Moderation hub", icon: ShieldCheck, visible: permissions.submissions || permissions.rights || permissions.catalog || permissions.users },
      { href: "/admin/submissions", label: "Submissions", icon: FileCheck, count: counts.submissions, visible: permissions.submissions },
      { href: "/admin/copyright", label: "Rights reports", icon: Flag, count: counts.reports, visible: permissions.rights },
      { href: "/admin/feedback", label: "Feedback & corrections", icon: MessageSquareWarning, count: counts.feedback, visible: permissions.submissions || permissions.catalog },
    ] },
    { title: "Library", links: [
      { href: "/admin/catalog", label: "Catalog", icon: Disc3, visible: permissions.catalog },
      { href: "/admin/catalog/bulk-upload", label: "Bulk upload", icon: FolderUp, visible: permissions.catalog },
      { href: "/admin/playlists", label: "Public playlists", icon: ListMusic, visible: permissions.catalog },
      { href: "/admin/creators", label: "Creator profiles", icon: BookOpen, count: counts.creators, visible: permissions.users },
    ] },
    { title: "Administration", links: [
      { href: "/admin/users", label: "Accounts", icon: Users, visible: permissions.users },
      { href: "/admin/audit-logs", label: "Audit trail", icon: History, visible: permissions.audit },
      { href: "/admin/notifications", label: "Email delivery", icon: Bell, visible: permissions.users },
      { href: "/admin/settings", label: "System settings", icon: Settings2, visible: permissions.settings },
    ] },
  ];
  const displayName = name || email || "Administrator";
  const activeHref = activeWorkspaceHref(pathname, sections.flatMap((section) => section.links.filter((link) => link.visible).map((link) => link.href)), ["/admin"]);

  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>("a[aria-current='page']");
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return;
    const offset = active.getBoundingClientRect().left - nav.getBoundingClientRect().left + nav.scrollLeft;
    nav.scrollLeft = Math.max(0, offset - (nav.clientWidth - active.getBoundingClientRect().width) / 2);
  }, [pathname]);

  return (
    <aside className="workspace-sidebar admin-sidebar">
      <div className="workspace-brand">
        <span><ShieldCheck size={20} aria-hidden="true" /></span>
        <div><strong>Library operations</strong><small>Role-restricted workspace</small></div>
      </div>
      <nav ref={navRef} aria-label="Administration navigation">
        {sections.map((section) => {
          const links = section.links.filter((link) => link.visible);
          if (!links.length) return null;
          return (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {links.map(({ href, label, icon: Icon, count }) => {
                const active = href === activeHref;
                return (
                  <Link key={href} href={href} prefetch={false} aria-current={active ? "page" : undefined}>
                    <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                    <span className="admin-nav-label">{label}</span>
                    {count ? <span className="admin-nav-count" aria-label={`${count} waiting`}>{count > 99 ? "99+" : count}</span> : null}
                  </Link>
                );
              })}
            </section>
          );
        })}
      </nav>
      <Link className="workspace-return" href="/explore" prefetch={false}>
        <ArrowUpRight size={15} aria-hidden="true" />Back to the library
      </Link>
      <div className="admin-sidebar-user">
        <UserAvatar src={image} name={name} email={email} />
        <div><strong title={displayName}>{displayName}</strong><small>{roleLabels[role]}</small></div>
        <button className="ui-icon-btn" type="button" aria-label="Sign out" title="Sign out" disabled={signingOut} onClick={() => { setSigningOut(true); void signOut({ redirectTo: "/admin/login" }); }}>
          {signingOut ? <LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> : <LogOut size={16} aria-hidden="true" />}
        </button>
      </div>
    </aside>
  );
}
