import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ stats: vi.fn(), latest: vi.fn() }));
vi.mock("@/lib/stats/site", () => ({ getWebsiteStats: m.stats }));
vi.mock("@/lib/releases", () => ({ getLatestReleaseCached: m.latest }));
import { WebsiteStatsPanel, WebsiteStatsView } from "@/app/ui/website-stats";

describe("home statistics availability", () => {
  beforeEach(() => vi.resetAllMocks());
  it("shows labelled placeholders instead of hiding cards or inventing zeroes", async () => {
    m.stats.mockRejectedValue(new Error("No database"));
    m.latest.mockRejectedValue(new Error("No GitHub"));
    const html = renderToStaticMarkup(await WebsiteStatsPanel({}));
    expect(html).toContain("Android downloads");
    expect(html).toContain("Windows downloads");
    expect(html).toContain("Qualifying plays");
    expect(html).toContain("Unavailable");
    expect(html).toContain("Some statistics are temporarily unavailable");
  });
  it("labels current-release downloads as partial when saved totals are unavailable", async () => {
    m.stats.mockRejectedValue(new Error("No database"));
    m.latest.mockResolvedValue({ unavailable: null, androidApk: { downloadCount: 12 }, windowsExe: { downloadCount: 5 }, windowsMsi: { downloadCount: 3 } });
    const html = renderToStaticMarkup(await WebsiteStatsPanel({}));
    expect(html).toContain(">12</strong>");
    expect(html).toContain(">8</strong>");
    expect(html).toContain("Current release only");
    expect(html).toContain("Unavailable");
  });
  it("shows real zero values when the database has recorded none", () => {
    const stats = { recordings: 0, artists: 0, albums: 0, playlists: 0, users: 0, visitors: 0, plays: 0, hours: 0, downloads: { android: 0, windowsExe: 0, windowsMsi: 0, windows: 0, lastObserved: new Date("2026-01-01") } };
    const html = renderToStaticMarkup(createElement(WebsiteStatsView, { stats }));
    expect(html).toContain(">0</strong>");
    expect(html).not.toContain("Unavailable");
    expect(html).not.toContain("Last observed");
    expect(html).not.toContain("2026-01-01");
  });
});
