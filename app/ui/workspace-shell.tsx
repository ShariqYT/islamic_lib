"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, type ReactNode, type RefObject } from "react";
import { ArrowUpRight, Bell, BellRing, ChartNoAxesCombined, Compass, Disc3, Heart, History, LayoutDashboard, ListMusic, Settings2, UploadCloud, Users, FileCheck, PanelsTopLeft } from "lucide-react";

const menus = {
  listener: [
    { title: "YOUR SPACE", links: [{ href: "/library", label: "Overview", icon: LayoutDashboard }, { href: "/library/liked", label: "Liked nasheeds", icon: Heart }, { href: "/library/playlists", label: "Your playlists", icon: ListMusic }, { href: "/library/albums", label: "Saved albums", icon: Disc3 }, { href: "/library/artists", label: "Following", icon: Users }] },
    { title: "MAKE IT YOURS", links: [{ href: "/recommendations", label: "For you", icon: Compass }, { href: "/history", label: "Listening history", icon: History }, { href: "/notifications", label: "Notifications", icon: Bell }, { href: "/reminders", label: "Reminders", icon: BellRing }, { href: "/upload", label: "Submit a nasheed", icon: UploadCloud }, { href: "/my-submissions", label: "My submissions", icon: FileCheck }, { href: "/settings", label: "Account settings", icon: Settings2 }] },
  ],
  creator: [
    { title: "YOUR STUDIO", links: [{ href: "/creator", label: "Overview", icon: PanelsTopLeft }, { href: "/creator/releases", label: "Your releases", icon: Disc3 }, { href: "/creator/analytics", label: "Listening insights", icon: ChartNoAxesCombined }, { href: "/creator/profile", label: "Creator profile", icon: Users }, { href: "/upload", label: "New submission", icon: UploadCloud }, { href: "/my-submissions", label: "Review status", icon: FileCheck }] },
  ],
};

type WorkspaceKind = keyof typeof menus | "admin";

function WorkspaceSidebarContent({ kind, pathname, navRef }: { kind: keyof typeof menus; pathname: string; navRef?: RefObject<HTMLElement | null> }) {
  const group = menus[kind];
  return (
    <aside className="workspace-sidebar">
      <div className="workspace-brand">
        <span>{kind === "creator" ? <UploadCloud size={20} /> : <Heart size={20} />}</span>
        <div>
          <strong>{kind === "creator" ? "Creator studio" : "Your listening home"}</strong>
          <small>A little space for what matters</small>
        </div>
      </div>
      <nav ref={navRef} aria-label={`${kind} workspace navigation`}>
        {group.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            {section.links.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || (href !== "/library" && href !== "/creator" && pathname.startsWith(href + "/"));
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
    </aside>
  );
}

function WorkspaceSidebar({ kind }: { kind: keyof typeof menus }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);

  // On narrow screens the menu becomes a horizontal strip; keep the current page's link in view.
  useEffect(() => {
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>("a[aria-current='page']");
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return;
    const navBox = nav.getBoundingClientRect();
    const linkBox = active.getBoundingClientRect();
    const offset = linkBox.left - navBox.left + nav.scrollLeft;
    nav.scrollLeft = Math.max(0, offset - (nav.clientWidth - linkBox.width) / 2);
  }, [pathname]);

  return <WorkspaceSidebarContent kind={kind} pathname={pathname} navRef={navRef} />;
}

/**
 * Presentation only. Every destination still enforces its original server permissions.
 * The administration area passes its own permission-aware `sidebar`.
 */
export function WorkspaceShell({ children, kind = "listener", sidebar }: { children: ReactNode; kind?: WorkspaceKind; sidebar?: ReactNode }) {
  return (
    <div className={`workspace-shell workspace-${kind}`}>
      {sidebar ?? (kind === "admin" ? null : (
        <Suspense fallback={<WorkspaceSidebarContent kind={kind} pathname="" />}>
          <WorkspaceSidebar kind={kind} />
        </Suspense>
      ))}
      <div className="workspace-content">{children}</div>
    </div>
  );
}
