import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";
import vercel from "@/vercel.json";

describe("Hobby resource policies", () => {
  it("schedules only the weekly download-count sync", () => {
    expect(vercel.crons).toEqual([{ path: "/api/cron/download-counts", schedule: "0 3 * * 0" }]);
  });
  it("does not use on-demand Next image transformations", () => {
    expect(nextConfig.images?.unoptimized).toBe(true);
  });
  it("sets bounded public caching only for static word data and illustrations", () => {
    for (const path of ["/quran-words/(.*)", "/worship/(.*)"]) {
      const rule = vercel.headers.find(entry => entry.source === path);
      expect(rule?.headers.find(header => header.key === "Cache-Control")?.value).toBe("public, max-age=0, must-revalidate, s-maxage=2592000");
    }
    expect(vercel.headers.some(entry => entry.source.startsWith("/api/"))).toBe(false);
  });
});
