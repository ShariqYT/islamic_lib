"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ArrowUpRight, Bell, BookOpen, ChartNoAxesCombined, Compass, Disc3, Heart, History, LayoutDashboard, ListMusic, Settings2, ShieldCheck, UploadCloud, Users, FileCheck, Flag, PanelsTopLeft } from "lucide-react";

const menus = {
  listener: [
    { title: "YOUR SPACE", links: [{ href: "/library", label: "Overview", icon: LayoutDashboard }, { href: "/library/liked", label: "Liked nasheeds", icon: Heart }, { href: "/library/playlists", label: "Your playlists", icon: ListMusic }, { href: "/library/albums", label: "Saved albums", icon: Disc3 }, { href: "/library/artists", label: "Following", icon: Users }] },
    { title: "MAKE IT YOURS", links: [{ href: "/recommendations", label: "For you", icon: Compass }, { href: "/history", label: "Listening history", icon: History }, { href: "/notifications", label: "Notifications", icon: Bell }, { href: "/upload", label: "Submit a nasheed", icon: UploadCloud }, { href: "/my-submissions", label: "My submissions", icon: FileCheck }, { href: "/settings", label: "Account settings", icon: Settings2 }] },
  ],
  admin: [
    { title: "WORKSPACE", links: [{ href: "/admin", label: "Overview", icon: LayoutDashboard }, { href: "/admin/submissions", label: "Submission review", icon: FileCheck }, { href: "/admin/copyright", label: "Rights reports", icon: Flag }, { href: "/admin/moderation", label: "Moderation hub", icon: ShieldCheck }] },
    { title: "LIBRARY OPERATIONS", links: [{ href: "/admin/catalog", label: "Catalog", icon: Disc3 }, { href: "/admin/playlists", label: "Public playlists", icon: ListMusic }, { href: "/admin/users", label: "Accounts", icon: Users }, { href: "/admin/creators", label: "Creator profiles", icon: BookOpen }, { href: "/admin/audit-logs", label: "Audit trail", icon: History }, { href: "/admin/notifications", label: "Delivery", icon: Bell }, { href: "/admin/settings", label: "System settings", icon: Settings2 }] },
  ],
  creator: [
    { title: "YOUR STUDIO", links: [{ href: "/creator", label: "Overview", icon: PanelsTopLeft }, { href: "/creator/releases", label: "Your releases", icon: Disc3 }, { href: "/creator/analytics", label: "Listening insights", icon: ChartNoAxesCombined }, { href: "/creator/profile", label: "Creator profile", icon: Users }, { href: "/upload", label: "New submission", icon: UploadCloud }, { href: "/my-submissions", label: "Review status", icon: FileCheck }] },
  ],
};

function WorkspaceSidebarContent({ kind, pathname }: { kind: keyof typeof menus; pathname: string }) {
  if (pathname === "/admin/login") return null;
  const group = menus[kind];
  return (
    <aside className="workspace-sidebar">
      <div className="workspace-brand">
        <span>{kind === "admin" ? <ShieldCheck size={20} /> : kind === "creator" ? <UploadCloud size={20} /> : <Heart size={20} />}</span>
        <div>
          <strong>{kind === "admin" ? "Library operations" : kind === "creator" ? "Creator studio" : "Your listening home"}</strong>
          <small>{kind === "admin" ? "Role-restricted workspace" : "A little space for what matters"}</small>
        </div>
      </div>
      <nav aria-label={`${kind} workspace navigation`}>
        {group.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            {section.links.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || (href !== "/admin" && href !== "/library" && href !== "/creator" && pathname.startsWith(href + "/"));
              return (
                <Link key={href} href={href} prefetch={false} aria-current={active ? "page" : undefined}>
                  <Icon size={17} strokeWidth={1.7} />
                  {label}
                </Link>
              );
            })}
          </section>
        ))}
      </nav>
      <Link className="workspace-return" href="/explore" prefetch={false}>
        <Compass size={17} />Back to discovery<ArrowUpRight size={14} />
      </Link>
      {kind === "admin" && <p className="workspace-permission-note">Available actions depend on your role. Permissions are checked on every page.</p>}
    </aside>
  );
}

function WorkspaceSidebar({ kind }: { kind: keyof typeof menus }) {
  const pathname = usePathname();
  return <WorkspaceSidebarContent kind={kind} pathname={pathname} />;
}

/** Presentation only. Every destination still enforces its original server permissions. */
export function WorkspaceShell({ children, kind = "listener", sidebar }: { children: ReactNode; kind?: keyof typeof menus; sidebar?: ReactNode }) {
  return (
    <div className={`workspace-shell workspace-${kind}`}>
      {sidebar ?? (
        <Suspense fallback={<WorkspaceSidebarContent kind={kind} pathname="" />}>
          <WorkspaceSidebar kind={kind} />
        </Suspense>
      )}
      <div className="workspace-content">{children}</div>
    </div>
  );
}
