import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";
import vercel from "@/vercel.json";

describe("Hobby resource policies", () => {
  it("does not schedule background maintenance on Vercel", () => {
    expect(vercel.crons).toEqual([]);
  });
  it("does not use on-demand Next image transformations", () => {
    expect(nextConfig.images?.unoptimized).toBe(true);
  });
  it("sets bounded public caching only for static word data and illustrations", () => {
    for (const path of ["/quran-words/(.*)", "/worship/(.*)"]) {
      const rule = vercel.headers.find(entry => entry.source === path);
      expect(rule?.headers.find(header => header.key === "Cache-Control")?.value).toMatch(/^public, max-age=\d+, s-maxage=\d+/);
    }
    expect(vercel.headers.some(entry => entry.source.startsWith("/api/"))).toBe(false);
  });
});
