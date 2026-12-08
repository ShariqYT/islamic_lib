import { describe, expect, it } from "vitest";
import { FALLBACK_RELEASE_VERSION, formatBytes, getLatestRelease, normalizeVersion } from "@/lib/releases";

describe("releases service & manifest sync", () => {
  it("normalizes semver tags cleanly", () => {
    expect(normalizeVersion("v1.0.0")).toBe("1.0.0");
    expect(normalizeVersion("V2.3.4-beta.1")).toBe("2.3.4-beta.1");
    expect(normalizeVersion("IslamicLib v1.2.0")).toBe("1.2.0");
    expect(normalizeVersion("")).toBe(FALLBACK_RELEASE_VERSION);
  });

  it("formats installer file sizes for display", () => {
    expect(formatBytes(0)).toBe("");
    expect(formatBytes(512 * 1024)).toBe("512 KB");
    expect(formatBytes(14.6 * 1024 * 1024)).toBe("14.6 MB");
  });

  it("resolves latest release info with Windows .exe/.msi and Android .apk links", async () => {
    const rel = await getLatestRelease();
    expect(rel.version).toMatch(/^\d+\.\d+\.\d+/);
    expect(rel.tagName).toMatch(/^v\d+\.\d+\.\d+/);
    // Only real assets get a URL. When GitHub is unreachable, or the repo is
    // private, the page must show a disabled button with a reason instead of a
    // synthesised link to a file that does not exist.
    if (rel.unavailable) {
      expect(rel.windowsExe).toBeNull();
      expect(rel.windowsMsi).toBeNull();
      expect(rel.androidApk).toBeNull();
    } else {
      for (const asset of [rel.windowsExe, rel.windowsMsi, rel.androidApk]) {
        if (asset) expect(asset.url).toBeTruthy();
      }
    }
  });

  it("never fabricates a download URL for an absent asset", async () => {
    const rel = await getLatestRelease();
    for (const asset of [rel.windowsExe, rel.windowsMsi, rel.androidApk]) {
      expect(asset?.url ?? "").not.toContain("app#app-steps-title");
    }
  });
});
