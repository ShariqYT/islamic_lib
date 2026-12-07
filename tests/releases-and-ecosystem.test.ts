import { describe, expect, it } from "vitest";
import { formatBytes, getLatestRelease, normalizeVersion } from "@/lib/releases";

describe("releases service & manifest sync", () => {
  it("normalizes semver tags cleanly", () => {
    expect(normalizeVersion("v1.0.0")).toBe("1.0.0");
    expect(normalizeVersion("V2.3.4-beta.1")).toBe("2.3.4-beta.1");
    expect(normalizeVersion("IslamicLib v1.2.0")).toBe("1.2.0");
    expect(normalizeVersion("")).toBe("1.0.0");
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
    expect(rel.windowsExe?.url).toBeTruthy();
    expect(rel.windowsMsi?.url).toBeTruthy();
    expect(rel.androidApk?.url).toBeTruthy();
  });
});
