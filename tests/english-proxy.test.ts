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
    expect(response.headers.get("x-middleware-rewrite")).toBe("https://example.com/en/explore");
    const redirect = proxy(new NextRequest("https://example.com/explore?lang=ur&sort=new"));
    expect(redirect.headers.get("location")).toBe("https://example.com/explore?sort=new");
    expect(proxy(new NextRequest("https://example.com/explore?lang=en")).headers.get("location")).toBe("https://example.com/explore");
  });
});
