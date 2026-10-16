import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageLoading } from "@/app/ui/page-loading";
import { RouteError } from "@/app/ui/route-error";
import { FileDropzone } from "@/app/ui/file-dropzone";
import GlobalError from "@/app/global-error";
import { readdirSync, statSync } from "node:fs";
import { adminDashboardScope } from "@/lib/admin/dashboard-scope";
import { DeltaBadge, Sparkline, formatAge } from "@/app/[lang]/admin/admin-ui";
import { hasPermission } from "@/lib/auth/permissions";

const read = (relPath: string) => readFileSync(path.join(process.cwd(), relPath), "utf8");
const listSourceFiles = (directory: string): string[] => readdirSync(path.join(process.cwd(), directory)).flatMap((entry) => {
  const relative = path.join(directory, entry);
  if (statSync(path.join(process.cwd(), relative)).isDirectory()) return listSourceFiles(relative);
  return /\.tsx?$/u.test(entry) ? [relative] : [];
});

describe("Complete screen-by-screen UX redesign", () => {
  it("renders accessible PageLoading states across all variants", () => {
    for (const variant of ["catalog", "workspace", "auth", "upload", "inline"] as const) {
      const html = renderToStaticMarkup(createElement(PageLoading, { variant, label: `Loading ${variant}` }));
      expect(html).toContain('role="status"');
      expect(html).toContain(`Loading ${variant}`);
    }
  });

  it("renders RouteError and GlobalError with recovery actions and brand identity", () => {
    const routeErrorHtml = renderToStaticMarkup(
      createElement(RouteError, {
        error: Object.assign(new Error("Temporary interruption"), { digest: "err-123" }),
        retry: () => undefined,
      }),
    );
    expect(routeErrorHtml).toContain("Not the end of the story.");
    expect(routeErrorHtml).toContain("Support reference: err-123");
    expect(routeErrorHtml).toContain("Try again");

    const globalErrorHtml = renderToStaticMarkup(
      createElement(GlobalError, {
        error: Object.assign(new Error("Boom"), { digest: "global-456" }),
        reset: () => undefined,
      }),
    );
    expect(globalErrorHtml).toContain("A brief pause in the library.");
    expect(globalErrorHtml).toContain("Reference: global-456");
    expect(globalErrorHtml).toContain("viewBox=\"0 0 512 512\"");
  });

  it("keeps route-level PageLoading Suspense boundaries on all protected admin, creator, and settings pages", () => {
    const protectedPages = [
      "app/[lang]/admin/page.tsx",
      "app/[lang]/admin/audit-logs/page.tsx",
      "app/[lang]/admin/catalog/page.tsx",
      "app/[lang]/admin/copyright/page.tsx",
      "app/[lang]/admin/creators/page.tsx",
      "app/[lang]/admin/moderation/page.tsx",
      "app/[lang]/admin/notifications/page.tsx",
      "app/[lang]/admin/playlists/page.tsx",
      "app/[lang]/admin/settings/page.tsx",
      "app/[lang]/admin/submissions/page.tsx",
      "app/[lang]/admin/users/page.tsx",
      "app/[lang]/creator/page.tsx",
      "app/[lang]/creator/analytics/page.tsx",
      "app/[lang]/creator/profile/page.tsx",
      "app/[lang]/creator/releases/page.tsx",
      "app/[lang]/settings/page.tsx",
    ];
    for (const pagePath of protectedPages) {
      const source = read(pagePath);
      expect(source, `${pagePath} should use PageLoading`).toContain("PageLoading");
      expect(source, `${pagePath} should wrap async content in Suspense`).toContain("<Suspense fallback={");
    }
  });

  it("renders every listener track list through the shared TrackCard with artwork", () => {
    expect(read("app/ui/track-card.tsx")).toContain("CatalogArtwork");
    expect(read("app/catalog/catalog-track-list.tsx")).toContain("TrackList");
    for (const filePath of [
      "app/[lang]/search/page.tsx",
      "app/[lang]/trending/page.tsx",
      "app/[lang]/recommendations/page.tsx",
      "app/[lang]/history/history-list.tsx",
      "app/[lang]/library/saved-track-list.tsx",
    ]) {
      const source = read(filePath);
      expect(source, `${filePath} must render tracks with the shared TrackCard`).toMatch(/TrackCard|CatalogTrackList/u);
    }
  });

  it("uses the Radix-based SelectField and confirm dialog instead of native controls", () => {
    const sources = listSourceFiles("app");
    for (const filePath of sources) {
      const source = read(filePath);
      if (filePath !== path.join("app", "ui", "select.tsx")) expect(source, `${filePath} should use SelectField instead of <select>`).not.toMatch(/<select[\s>]/u);
      expect(source, `${filePath} should use confirmAction instead of window.confirm`).not.toContain("window.confirm(");
      expect(source, `${filePath} should use toasts instead of window.alert`).not.toMatch(/(?:window\.)?\balert\(/u);
    }
  });

  it("scopes the administration dashboard to each role's permissions", () => {
    expect(adminDashboardScope("MODERATOR")).toEqual({ listening: false, catalog: false, accounts: false, creators: false, submissions: true, rights: true, audit: false });
    expect(adminDashboardScope("ADMIN")).toEqual({ listening: true, catalog: true, accounts: true, creators: true, submissions: true, rights: true, audit: true });
    expect(Object.values(adminDashboardScope("SUPER_ADMIN")).every(Boolean)).toBe(true);
    expect(Object.values(adminDashboardScope("USER")).some(Boolean)).toBe(false);
  });

  it("formats administration deltas and ages for the analytics dashboard", () => {
    const now = Date.UTC(2026, 9, 15, 12);
    expect(formatAge(new Date(now - 30 * 60_000), now)).toBe("30m ago");
    expect(formatAge(new Date(now - 5 * 3_600_000), now)).toBe("5h ago");
    expect(formatAge(new Date(now - 3 * 86_400_000), now)).toBe("3d ago");
    expect(renderToStaticMarkup(createElement(DeltaBadge, { value: 12, previous: 0 }))).toContain("New");
    const growth = renderToStaticMarkup(createElement(DeltaBadge, { value: 150, previous: 100 }));
    expect(growth).toContain("50%");
    expect(growth).toContain('data-tone="good"');
    expect(renderToStaticMarkup(createElement(DeltaBadge, { value: 80, previous: 100 }))).toContain('data-tone="bad"');
  });

  it("draws discrete daily counts as bars and continuous series as a line", () => {
    const bars = renderToStaticMarkup(createElement(Sparkline, { values: [0, 2, 0, 1], label: "New accounts", variant: "bars" }));
    expect(bars.match(/<rect/gu)).toHaveLength(4);
    expect(bars).toContain('opacity="0.2"');
    expect(bars).not.toContain("<path");
    const line = renderToStaticMarkup(createElement(Sparkline, { values: [3, 5, 4], label: "Plays" }));
    expect(line).toContain("<path");
    expect(line).not.toContain("<rect");
  });

  it("only syncs the personal library for accounts that have one", () => {
    expect(hasPermission("USER", "library:manage-own")).toBe(true);
    expect(hasPermission("CREATOR", "library:manage-own")).toBe(true);
    expect(hasPermission("MODERATOR", "library:manage-own")).toBe(false);
    expect(hasPermission("ADMIN", "library:manage-own")).toBe(false);
    for (const filePath of ["app/player/player-shell.tsx", "app/catalog/save-to-library-button.tsx", "app/[lang]/explore/track-actions.tsx"]) {
      const source = read(filePath);
      expect(source, `${filePath} should read the shared client session`).toContain("useSession()");
      expect(source, `${filePath} should check the personal library permission`).toContain('"library:manage-own"');
    }
    expect(read("app/[lang]/layout.tsx"), "the session provider must wrap the header, pages, and player").toMatch(/<AuthSessionProvider>[\s\S]*<SiteHeader \/>[\s\S]*<DeferredPlayerShell \/>[\s\S]*<\/AuthSessionProvider>/u);
  });

  it("renders FileDropzone for audio, artwork, and evidence with optional remove control", () => {
    const fakeFile = { name: "recitation.mp3", size: 4 * 1024 * 1024 } as File;
    const htmlWithClear = renderToStaticMarkup(
      createElement(FileDropzone, {
        id: "test-file",
        name: "file",
        accept: ".mp3",
        disabled: false,
        file: fakeFile,
        kind: "evidence",
        onSelect: () => undefined,
        onClear: () => undefined,
      }),
    );
    expect(htmlWithClear).toContain("recitation.mp3");
    expect(htmlWithClear).toContain("4.00 MB");
    expect(htmlWithClear).toContain("Remove");
  });
});
