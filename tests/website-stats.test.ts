import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it, vi } from "vitest";
import { downloadPlatform, downloadTotals } from "@/lib/stats/downloads-policy";
const { snapshotAsset, platform } = createRequire(import.meta.url)("../scripts/snapshot-release-downloads.cjs");
const { cleanupTargets } = createRequire(import.meta.url)("../scripts/prune-release-assets.cjs");

describe("persistent download statistics", () => {
  it("separates Windows formats from Android and ignores non-installers", () => {
    expect(["app.apk", "setup.EXE", "app.msi", "latest.json"].map(downloadPlatform)).toEqual(["android", "windows-exe", "windows-msi", null]);
    expect(["app.apk", "setup.EXE", "app.msi", "latest.json"].map(platform)).toEqual(["android", "windows-exe", "windows-msi", null]);
    expect(downloadTotals([{ platform: "android", count: 8 }, { platform: "windows-exe", count: 3 }, { platform: "windows-msi", count: 2 }])).toEqual({ android: 8, windowsExe: 3, windowsMsi: 2, windows: 5 });
  });
  it("saves each asset by immutable id with a monotonic count", async () => {
    const updateOne = vi.fn().mockResolvedValue({});
    await snapshotAsset({ updateOne }, "owner/repo", { id: 123, name: "app.apk", download_count: 12 }, "v1");
    expect(updateOne).toHaveBeenCalledWith({ repo: "owner/repo", assetId: 123 }, expect.objectContaining({ $max: { count: 12 }, $set: expect.objectContaining({ platform: "android", tag: "v1" }) }), { upsert: true });
    await expect(snapshotAsset({ updateOne }, "owner/repo", { id: 123, name: "app.apk" }, "v1")).rejects.toThrow();
    expect(updateOne).toHaveBeenCalledOnce();
  });
  it("snapshots before the local and CI publishers can replace assets", () => {
    const local = readFileSync("publish-release.bat", "utf8");
    const workflow = readFileSync(".github/workflows/native-apps.yml", "utf8");
    expect(local.indexOf("node scripts\\snapshot-release-downloads.cjs")).toBeGreaterThan(-1);
    expect(local.indexOf("node scripts\\snapshot-release-downloads.cjs")).toBeLessThan(local.indexOf("gh release upload"));
    expect(workflow.indexOf("node scripts/snapshot-release-downloads.cjs")).toBeLessThan(workflow.indexOf("uses: softprops/action-gh-release"));
  });
  it("records a fresh count before deleting and refuses deletion if recording fails", async () => {
    const asset = { id: 4, name: "app.apk", tag: "v1" };
    const calls: string[] = [];
    const ops = { recheck: () => calls.push("check"), readAsset: () => ({ id: 4, name: "app.apk", download_count: 7 }), record: async () => { calls.push("save"); }, remove: () => calls.push("delete") };
    await cleanupTargets([asset], ops);
    expect(calls).toEqual(["check", "save", "delete"]);
    const remove = vi.fn();
    await expect(cleanupTargets([asset], { ...ops, record: async () => { throw new Error("database down"); }, remove })).rejects.toThrow();
    expect(remove).not.toHaveBeenCalled();
    await expect(cleanupTargets([asset], { ...ops, readAsset: () => ({ id: 5, name: "app.apk" }), remove })).rejects.toThrow();
    expect(remove).not.toHaveBeenCalled();
  });
});
