import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { activeWorkspaceHref } from "@/lib/navigation/workspace";

const nav = vi.hoisted(() => ({ pathname: "/creator/bulk-upload" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname, useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next-auth/react", () => ({ signOut: vi.fn() }));
import { WorkspaceShell } from "@/app/ui/workspace-shell";
import { AdminSidebarNav } from "@/app/(site)/admin/admin-sidebar-nav";
import { WorshipShell } from "@/app/ui/worship-shell";

const allPermissions = { submissions: true, rights: true, catalog: true, users: true, audit: true, settings: true };

describe("organized sidebars", () => {
  it("includes creator bulk upload and highlights only its own route", () => {
    nav.pathname = "/creator/bulk-upload";
    // The component's TypeScript props require children even with createElement.
    // eslint-disable-next-line react/no-children-prop
    const html = renderToStaticMarkup(createElement(WorkspaceShell, { kind: "creator", children: createElement("div", null, "Content") }));
    expect(html).toContain('href="/creator/bulk-upload"');
    expect(html).toContain("Bulk submissions");
    expect(html).toContain("SUBMISSIONS");
    expect(html).toMatch(/href="\/creator\/bulk-upload"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/creator\/bulk-upload"/);
    expect((html.match(/aria-current="page"/g) ?? [])).toHaveLength(1);
  });
  it("shows admin bulk upload only with catalog access and marks the most specific route", () => {
    nav.pathname = "/admin/catalog/bulk-upload";
    const props = { role: "ADMIN" as const, name: "Admin", email: "", counts: { submissions: 0, reports: 0, creators: 0, feedback: 0 } };
    const admin = renderToStaticMarkup(createElement(AdminSidebarNav, { ...props, permissions: allPermissions }));
    expect(admin).toContain('href="/admin/catalog/bulk-upload"');
    expect((admin.match(/aria-current="page"/g) ?? [])).toHaveLength(1);
    expect(admin).toMatch(/href="\/admin\/catalog\/bulk-upload"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/admin\/catalog\/bulk-upload"/);
    const moderator = renderToStaticMarkup(createElement(AdminSidebarNav, { ...props, role: "MODERATOR", permissions: { ...allPermissions, catalog: false } }));
    expect(moderator).not.toContain('href="/admin/catalog/bulk-upload"');
  });
  it("keeps listener and worship links grouped and available", () => {
    nav.pathname = "/library/liked";
    // eslint-disable-next-line react/no-children-prop
    const listener = renderToStaticMarkup(createElement(WorkspaceShell, { kind: "listener", children: "Content" }));
    for (const href of ["/library", "/library/liked", "/my-submissions", "/settings", "/prayer-guide", "/dua"]) expect(listener).toContain(`href="${href}"`);
    expect((listener.match(/aria-current="page"/g) ?? [])).toHaveLength(1);
    nav.pathname = "/prayer-guide/fajr/sunnah-1";
    // eslint-disable-next-line react/no-children-prop
    const worship = renderToStaticMarkup(createElement(WorshipShell, { children: "Content" }));
    expect(worship).toContain("Prayer &amp; reflection");
    for (const href of ["/prayer-guide", "/dua", "/reminders", "/ramadan", "/quran", "/library"]) expect(worship).toContain(`href="${href}"`);
    expect((worship.match(/aria-current="page"/g) ?? [])).toHaveLength(1);
  });
  it("does not mark a workspace root for unrelated nested pages", () => {
    expect(activeWorkspaceHref("/creator/bulk-upload", ["/creator", "/creator/bulk-upload"], ["/creator"])).toBe("/creator/bulk-upload");
    expect(activeWorkspaceHref("/admin/catalog/bulk-upload/", ["/admin", "/admin/catalog", "/admin/catalog/bulk-upload"], ["/admin"])).toBe("/admin/catalog/bulk-upload");
    expect(activeWorkspaceHref("/admin/catalog-extra", ["/admin", "/admin/catalog"], ["/admin"])).toBeUndefined();
  });
});
