import { afterEach, describe, expect, it, vi } from "vitest";
import { isSameOriginRequest, sameOriginFailureResponse } from "@/lib/auth/same-origin";

describe("same-origin mutation protection", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("accepts the configured application origin", () => {
    vi.stubEnv("AUTH_URL", "https://library.example");
    const request = new Request("https://library.example/api/account/profile", {
      headers: { origin: "https://library.example" },
    });
    expect(isSameOriginRequest(request)).toBe(true);
  });

  it("rejects a different origin and requests without an origin", () => {
    vi.stubEnv("AUTH_URL", "https://library.example");
    expect(isSameOriginRequest(new Request("https://library.example/api/account/profile", {
      headers: { origin: "https://attacker.example" },
    }))).toBe(false);
    expect(isSameOriginRequest(new Request("https://library.example/api/account/profile"))).toBe(false);
  });

  it("uses the request origin when no application URL is configured", () => {
    vi.stubEnv("AUTH_URL", "");
    expect(isSameOriginRequest(new Request("http://localhost:3000/api/account/profile", {
      headers: { origin: "http://localhost:3000" },
    }))).toBe(true);
  });

  it("accepts the public host forwarded by a proxy when no application URL is configured", () => {
    vi.stubEnv("AUTH_URL", "");
    expect(isSameOriginRequest(new Request("http://0.0.0.0:3000/api/library/favorites", {
      method: "POST",
      headers: { origin: "https://preview.library.example", host: "preview.library.example" },
    }))).toBe(true);
    expect(isSameOriginRequest(new Request("http://0.0.0.0:3000/api/library/favorites", {
      method: "POST",
      headers: { origin: "https://preview.library.example", host: "0.0.0.0:3000", "x-forwarded-host": "preview.library.example" },
    }))).toBe(true);
  });

  it("still rejects a foreign origin when falling back to the forwarded host", () => {
    vi.stubEnv("AUTH_URL", "");
    expect(isSameOriginRequest(new Request("http://0.0.0.0:3000/api/library/favorites", {
      method: "POST",
      headers: { origin: "https://attacker.example", host: "preview.library.example" },
    }))).toBe(false);
    expect(isSameOriginRequest(new Request("http://0.0.0.0:3000/api/library/favorites", {
      method: "POST",
      headers: { origin: "https://preview.library.example:8443", host: "preview.library.example" },
    }))).toBe(false);
  });

  it("returns a non-cacheable rejection for cross-origin public form requests", () => {
    vi.stubEnv("AUTH_URL", "https://library.example");
    const response = sameOriginFailureResponse(new Request("https://library.example/api/auth/register", {
      method: "POST",
      headers: { origin: "https://attacker.example" },
    }));
    expect(response?.status).toBe(403);
    expect(response?.headers.get("Cache-Control")).toBe("no-store");
  });
});
