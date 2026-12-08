import { describe, expect, it } from "vitest";
import {
  RECOMMENDED_WINDOWS_FORMAT,
  isSafeDownloadUrl,
  resolveDownload,
} from "@/lib/releases/download-availability";

describe("release download availability", () => {
  it("recommends the MSI installer over the NSIS setup", () => {
    expect(RECOMMENDED_WINDOWS_FORMAT).toBe("msi");
  });

  it("only enables a download when the asset exists and the URL is safe", () => {
    const ok = resolveDownload({
      kind: "windows",
      privateRepo: false,
      assetPresent: true,
      url: "https://github.com/ShariqYT/islamic_lib/releases/download/v1.0.0/IslamicLib-Windows.msi",
    });
    expect(ok.enabled).toBe(true);
    expect(ok.reason).toBeNull();
  });

  it("disables the button and explains when the asset is missing", () => {
    const missing = resolveDownload({
      kind: "android",
      privateRepo: false,
      assetPresent: false,
      url: null,
    });
    expect(missing.enabled).toBe(false);
    expect(missing.reason).toMatch(/No verified Android APK/i);
  });

  it("disables the button when the repository is private", () => {
    const privateRepo = resolveDownload({
      kind: "windows",
      privateRepo: true,
      assetPresent: true,
      url: "/api/releases/download/windows-msi",
    });
    expect(privateRepo.enabled).toBe(false);
    expect(privateRepo.reason).toMatch(/private/i);
  });

  it("rejects unsafe download targets", () => {
    expect(isSafeDownloadUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeDownloadUrl("http://github.com/x.msi")).toBe(false);
    expect(isSafeDownloadUrl("https://attacker.example/payload.msi")).toBe(false);
    expect(isSafeDownloadUrl("https://github.com/ShariqYT/islamic_lib/releases/a.msi")).toBe(true);
    expect(isSafeDownloadUrl("/api/releases/download/windows-msi")).toBe(true);
  });

  it("refuses to enable a safe-looking asset whose URL is not allowed", () => {
    const blocked = resolveDownload({
      kind: "windows",
      privateRepo: false,
      assetPresent: true,
      url: "https://attacker.example/IslamicLib.msi",
    });
    expect(blocked.enabled).toBe(false);
  });
});
