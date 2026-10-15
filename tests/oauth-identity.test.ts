import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getVerifiedOAuthIdentity } from "@/lib/auth/oauth-account";

afterEach(() => vi.unstubAllGlobals());

describe("verified social identities", () => {
  it("accepts a Google identity only with a verified, valid email", async () => {
    await expect(getVerifiedOAuthIdentity({
      provider: "google",
      providerAccountId: "google-user-1",
      profile: { email: "Listener@Example.test", email_verified: true, name: "Listener" },
    })).resolves.toEqual({
      provider: "google",
      providerAccountId: "google-user-1",
      email: "listener@example.test",
      name: "Listener",
    });

    await expect(getVerifiedOAuthIdentity({
      provider: "google",
      providerAccountId: "google-user-2",
      profile: { email: "listener@example.test", email_verified: false },
    })).resolves.toBeNull();
  });

  it("chooses GitHub's verified primary email and ignores unverified addresses", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify([
      { email: "unverified@example.test", primary: true, verified: false },
      { email: "secondary@example.test", primary: false, verified: true },
      { email: "Primary@Example.test", primary: true, verified: true },
    ]), { status: 200, headers: { "Content-Type": "application/json" } })));

    await expect(getVerifiedOAuthIdentity({
      provider: "github",
      providerAccountId: "github-user-1",
      accessToken: "test-token",
      profile: { login: "listener" },
    })).resolves.toEqual({
      provider: "github",
      providerAccountId: "github-user-1",
      email: "primary@example.test",
      name: "listener",
    });
  });
});
