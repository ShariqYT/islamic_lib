"use client";

import Link from "next/link";
import { useI18n } from "@/app/ui/i18n";
import { activeWorkspaceHref } from "@/lib/navigation/workspace";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, type ReactNode, type RefObject } from "react";
import { ArrowUpRight, Bell, BellRing, ChartNoAxesCombined, Compass, Disc3, Heart, History, LayoutDashboard, ListMusic, Settings2, UploadCloud, Users, FileCheck, PanelsTopLeft, FolderUp, BookOpen } from "lucide-react";

const menus = {
  listener: [
    { title: "yourSpace", links: [{ href: "/library", label: "overview", icon: LayoutDashboard }, { href: "/library/liked", label: "liked", icon: Heart }, { href: "/library/playlists", label: "playlists", icon: ListMusic }, { href: "/library/albums", label: "albums", icon: Disc3 }, { href: "/library/artists", label: "following", icon: Users }] },
    { title: "activity", links: [{ href: "/recommendations", label: "forYou", icon: Compass }, { href: "/history", label: "history", icon: History }, { href: "/notifications", label: "notifications", icon: Bell }, { href: "/reminders", label: "reminders", icon: BellRing }] },
    { title: "contribute", links: [{ href: "/upload", label: "submit", icon: UploadCloud }, { href: "/my-submissions", label: "mySubmissions", icon: FileCheck }] },
    { title: "learnReflect", links: [{ href: "/prayer-guide", label: "prayerGuide", icon: BookOpen }, { href: "/dua", label: "duaReflection", icon: Heart }] },
    { title: "account", links: [{ href: "/settings", label: "settings", icon: Settings2 }] },
  ],
  creator: [
    { title: "yourStudio", links: [{ href: "/creator", label: "overview", icon: PanelsTopLeft }, { href: "/creator/releases", label: "releases", icon: Disc3 }, { href: "/creator/analytics", label: "insights", icon: ChartNoAxesCombined }, { href: "/creator/profile", label: "creatorProfile", icon: Users }] },
    { title: "submissions", links: [{ href: "/upload", label: "newSubmission", icon: UploadCloud }, { href: "/creator/bulk-upload", label: "bulkSubmission", icon: FolderUp }, { href: "/my-submissions", label: "reviewStatus", icon: FileCheck }] },
  ],
} satisfies Record<string, Array<{ title: keyof Dictionary["workspace"]; links: Array<{ href: string; label: keyof Dictionary["workspace"]; icon: typeof Heart }> }>>;

type WorkspaceKind = keyof typeof menus | "admin";

function WorkspaceSidebarContent({ kind, pathname, navRef }: { kind: keyof typeof menus; pathname: string; navRef?: RefObject<HTMLElement | null> }) {
  const group = menus[kind];
  const { t } = useI18n();
  const w = t.workspace;
  const activeHref = activeWorkspaceHref(pathname, group.flatMap((section) => section.links.map((link) => link.href)), ["/library", "/creator"]);
  return (
    <aside className="workspace-sidebar">
      <div className="workspace-brand">
        <span>{kind === "creator" ? <UploadCloud size={20} /> : <Heart size={20} />}</span>
        <div>
          <strong>{kind === "creator" ? w.studio : w.listeningHome}</strong>
          <small>{w.tagline}</small>
        </div>
      </div>
      <nav ref={navRef} aria-label={`${kind} workspace navigation`}>
        {group.map((section) => (
          <section key={section.title}>
            <h2>{w[section.title]}</h2>
            {section.links.map(({ href, label, icon: Icon }) => {
              const active = href === activeHref;
              return (
                <Link key={href} href={href} prefetch={false} aria-current={active ? "page" : undefined}>
                  <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
                  {w[label]}
                </Link>
              );
            })}
          </section>
        ))}
      </nav>
      <Link className="workspace-return" href="/explore" prefetch={false}>
        <Compass size={17} />{w.backToDiscovery}<ArrowUpRight size={14} />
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
