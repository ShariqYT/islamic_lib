import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "@/next.config";

describe("site-wide security headers", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("permits React debugging eval in development only", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const devRules = await nextConfig.headers?.();
    const devCsp = devRules?.[0]?.headers.find(({ key }) => key === "Content-Security-Policy")?.value;
    expect(devCsp).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval'");
    vi.stubEnv("NODE_ENV", "production");
    const productionRules = await nextConfig.headers?.();
    const productionCsp = productionRules?.[0]?.headers.find(({ key }) => key === "Content-Security-Policy")?.value;
    expect(productionCsp).not.toContain("'unsafe-eval'");
  });
  it("allows direct R2 uploads and configured HTTPS storage origins", async () => {
    vi.stubEnv("R2_ENDPOINT", "https://storage.example.com/path");
    const rules = await nextConfig.headers?.();
    const csp = rules?.[0]?.headers.find(({ key }) => key === "Content-Security-Policy")?.value ?? "";
    const connect = csp.split("; ").find(part => part.startsWith("connect-src")) ?? "";
    expect(connect).toContain("https://*.r2.cloudflarestorage.com");
    expect(connect).toContain("https://storage.example.com");
  });
  it("sets browser hardening headers on every application path", async () => {
    const rules = await nextConfig.headers?.();
    expect(rules?.length).toBeGreaterThanOrEqual(3);
    expect(rules?.[0]?.source).toBe("/:path*");
    const headers = new Map(rules?.[0]?.headers.map(({ key, value }) => [key.toLowerCase(), value]));
    // CSP and cross-origin isolation: no framing, no cross-origin opener,
    // inline objects blocked, and an upgrade to HTTPS in production.
    const csp = headers.get("content-security-policy") ?? "";
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(headers.get("cross-origin-opener-policy")).toBe("same-origin");
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("x-frame-options")).toBe("DENY");
    expect(headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("permissions-policy")).toContain("microphone=()");
    // Private account/API surfaces are kept out of search indexes.
    const privateHeaders = new Map(rules?.[1]?.headers.map(({ key, value }) => [key.toLowerCase(), value]));
    expect(rules?.[1]?.source).toContain("api");
    expect(privateHeaders.get("x-robots-tag")).toBe("noindex, nofollow");
    const serviceWorkerRule = rules?.find((rule) => rule.source === "/sw.js");
    expect(serviceWorkerRule).toBeDefined();
    const serviceWorkerHeaders = new Map(serviceWorkerRule?.headers.map(({ key, value }) => [key.toLowerCase(), value]));
    expect(serviceWorkerHeaders.get("cache-control")).toBe("no-cache, no-store, must-revalidate");
  });

  it("only enables transport security in production builds", async () => {
    const headers = await nextConfig.headers?.();
    const policy = headers?.[0]?.headers.find(({ key }) => key === "Strict-Transport-Security");
    if (process.env.NODE_ENV === "production") expect(policy?.value).toBe("max-age=31536000");
    else expect(policy).toBeUndefined();
  });
});
