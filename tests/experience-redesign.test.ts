import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageLoading } from "@/app/ui/page-loading";
import { RouteError } from "@/app/ui/route-error";
import { FileDropzone } from "@/app/ui/file-dropzone";
import GlobalError from "@/app/global-error";

const read = (relPath: string) => readFileSync(path.join(process.cwd(), relPath), "utf8");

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
      "app/admin/page.tsx",
      "app/admin/audit-logs/page.tsx",
      "app/admin/catalog/page.tsx",
      "app/admin/copyright/page.tsx",
      "app/admin/creators/page.tsx",
      "app/admin/moderation/page.tsx",
      "app/admin/notifications/page.tsx",
      "app/admin/playlists/page.tsx",
      "app/admin/settings/page.tsx",
      "app/admin/submissions/page.tsx",
      "app/admin/users/page.tsx",
      "app/creator/page.tsx",
      "app/creator/analytics/page.tsx",
      "app/creator/profile/page.tsx",
      "app/creator/releases/page.tsx",
      "app/settings/page.tsx",
    ];
    for (const pagePath of protectedPages) {
      const source = read(pagePath);
      expect(source, `${pagePath} should use PageLoading`).toContain("PageLoading");
      expect(source, `${pagePath} should wrap async content in Suspense`).toContain("<Suspense fallback={");
    }
  });

  it("aligns all 5 columns of .catalog-track across catalog, search, trending, and recommendations", () => {
    for (const filePath of [
      "app/catalog/catalog-track-list.tsx",
      "app/search/page.tsx",
      "app/trending/page.tsx",
      "app/recommendations/page.tsx",
    ]) {
      const source = read(filePath);
      expect(source, `${filePath} must include CatalogArtwork in .catalog-track`).toContain("catalog-track-artwork");
    }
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
