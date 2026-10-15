import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";

describe("site-wide security headers", () => {
  it("sets browser hardening headers on every application path", async () => {
    const rules = await nextConfig.headers?.();
    expect(rules).toHaveLength(2);
    expect(rules?.[0]?.source).toBe("/:path*");
    const headers = new Map(rules?.[0]?.headers.map(({ key, value }) => [key.toLowerCase(), value]));
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("x-frame-options")).toBe("DENY");
    expect(headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("permissions-policy")).toContain("microphone=()");
    const serviceWorkerHeaders = new Map(rules?.[1]?.headers.map(({ key, value }) => [key.toLowerCase(), value]));
    expect(rules?.[1]?.source).toBe("/sw.js");
    expect(serviceWorkerHeaders.get("cache-control")).toBe("no-cache, no-store, must-revalidate");
  });

  it("only enables transport security in production builds", async () => {
    const headers = await nextConfig.headers?.();
    const policy = headers?.[0]?.headers.find(({ key }) => key === "Strict-Transport-Security");
    if (process.env.NODE_ENV === "production") expect(policy?.value).toBe("max-age=31536000");
    else expect(policy).toBeUndefined();
  });
});
