import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

describe("English-only website routing", () => {
  it("redirects old localized links to the same clean path and keeps other query values", () => {
    const response = proxy(new NextRequest("https://example.com/ur/explore?sort=new"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://example.com/explore?sort=new");
    expect(response.cookies.get("nl-lang")).toBeUndefined();
  });
  it("ignores old language cookies and removes non-English language query parameters", () => {
    const response = proxy(new NextRequest("https://example.com/explore", { headers: { cookie: "nl-lang=ar" } }));
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
    const redirect = proxy(new NextRequest("https://example.com/explore?lang=ur&sort=new"));
    expect(redirect.headers.get("location")).toBe("https://example.com/explore?sort=new");
    expect(proxy(new NextRequest("https://example.com/explore?lang=en")).headers.get("location")).toBe("https://example.com/explore");
  });
  it("passes nested clean routes through without rewriting", () => {
    for (const path of ["/", "/app", "/quran/1/1", "/prayer-guide/fajr"]) {
      const response = proxy(new NextRequest(`https://example.com${path}`));
      expect(response.headers.get("x-middleware-next")).toBe("1");
      expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    }
  });
  it("redirects nested legacy routes and keeps private routes out of search indexes", () => {
    const legacy = proxy(new NextRequest("https://example.com/en/admin/catalog?tab=tracks"));
    expect(legacy.headers.get("location")).toBe("https://example.com/admin/catalog?tab=tracks");
    expect(legacy.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(proxy(new NextRequest("https://example.com/admin/catalog")).headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(proxy(new NextRequest("https://example.com/ur/quran/1/1?verse=3")).headers.get("location")).toBe("https://example.com/quran/1/1?verse=3");
  });

});

describe("proxy matcher", () => {
  it("runs for legacy paths and language query strings, not ordinary pages or APIs", async () => {
    const { unstable_doesMiddlewareMatch } = await import("next/experimental/testing/server");
    const { config } = await import("@/proxy");
    const match = (url: string) => unstable_doesMiddlewareMatch({ config, nextConfig: {}, url });
    for (const url of ["/ur/explore?sort=new", "/en", "/explore?lang=ur", "/?lang=en", "/admin?lang=ar"]) expect(match(url), url).toBe(true);
    for (const url of ["/", "/explore", "/tracks/something", "/api/catalog/tracks?lang=ur", "/_next/static/chunk.js?lang=en", "/brand/icon.png?lang=en"]) expect(match(url), url).toBe(false);
  });
});
