import { describe, expect, it } from "vitest";
import {
  constantTimeTextEqual,
  hashOpaqueToken,
  isValidPkceChallenge,
  isValidPkceVerifier,
  nativeClientId,
  nativeRedirectUri,
  pkceChallenge,
  randomOpaqueToken,
} from "@/lib/native-auth/pkce";

describe("native auth PKCE primitives", () => {
  it("uses a fixed first-party client and deep-link callback", () => {
    expect(nativeClientId).toBe("islamiclib-player");
    expect(nativeRedirectUri).toBe("islamiclib-player://auth/callback");
  });

  it("generates opaque URL-safe tokens and hashes them deterministically", () => {
    const token = randomOpaqueToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hashOpaqueToken(token)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashOpaqueToken(token)).toBe(hashOpaqueToken(token));
    expect(hashOpaqueToken(token)).not.toBe(token);
  });

  it("matches the RFC 7636 S256 example and validates verifier sizes", () => {
    expect(pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe(
      "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
    );
    const verifier = randomOpaqueToken();
    const challenge = pkceChallenge(verifier);
    expect(isValidPkceVerifier(verifier)).toBe(true);
    expect(isValidPkceChallenge(challenge)).toBe(true);
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(isValidPkceVerifier("short")).toBe(false);
    expect(isValidPkceChallenge("not-a-challenge")).toBe(false);
  });

  it("compares equal values without treating unequal lengths as equal", () => {
    expect(constantTimeTextEqual("same", "same")).toBe(true);
    expect(constantTimeTextEqual("same", "diff")).toBe(false);
    expect(constantTimeTextEqual("same", "same!")).toBe(false);
  });
});
