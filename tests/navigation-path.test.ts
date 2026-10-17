import { describe, expect, it } from "vitest";
import { isNavigationPathActive, normalizeNavigationPath } from "@/lib/navigation/path";

describe("public navigation paths", () => {
  it("normalizes localized rewrites and trailing slashes", () => {
    expect(normalizeNavigationPath("/en/explore/" )).toBe("/explore");
    expect(normalizeNavigationPath("/ur/ramadan#ramadan-shelf-eid")).toBe("/ramadan");
    expect(normalizeNavigationPath("/")).toBe("/");
  });

  it("marks exact and nested destinations active without matching neighboring paths", () => {
    expect(isNavigationPathActive("/creators/verified-voice", "/creators")).toBe(true);
    expect(isNavigationPathActive("/stations/evening-calm", "/stations")).toBe(true);
    expect(isNavigationPathActive("/ar/ramadan", "/ramadan#ramadan-shelf-eid")).toBe(true);
    expect(isNavigationPathActive("/new-releases", "/")).toBe(false);
    expect(isNavigationPathActive("/explore-more", "/explore")).toBe(false);
    expect(isNavigationPathActive("/en/", "/")).toBe(true);
  });
});
