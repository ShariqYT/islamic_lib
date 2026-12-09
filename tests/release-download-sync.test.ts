import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ connect: vi.fn(), init: vi.fn(), bulkWrite: vi.fn(), find: vi.fn() }));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: m.connect }));
vi.mock("@/models/release-download", () => ({ ReleaseDownloadModel: { init: m.init, bulkWrite: m.bulkWrite, find: m.find } }));
import { syncReleaseDownloads } from "@/lib/stats/downloads";

describe("GitHub download snapshots", () => {
  beforeEach(() => { vi.resetAllMocks(); });
  it("upserts observed assets by id without deleting historical records", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ tag_name: "v1", draft: false, prerelease: false, assets: [
      { id: 101, name: "app.apk", state: "uploaded", download_count: 7 },
      { id: 102, name: "app.exe", state: "uploaded", download_count: 3 },
      { id: 103, name: "latest.json", state: "uploaded", download_count: 9 },
    ] }]), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await syncReleaseDownloads()).toMatchObject({ assets: 2 });
    const operations = m.bulkWrite.mock.calls[0][0];
    expect(operations).toHaveLength(2);
    expect(operations[0].updateOne).toMatchObject({ filter: { assetId: 101 }, update: { $max: { count: 7 } }, upsert: true });
    expect(operations[1].updateOne.update.$max).toEqual({ count: 3 });
    expect(m.init).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
  it("does not change stored counts when GitHub is unavailable or returns malformed counts", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
    await expect(syncReleaseDownloads()).rejects.toThrow();
    expect(m.bulkWrite).not.toHaveBeenCalled();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify([{ tag_name: "v1", draft: false, prerelease: false, assets: [{ id: 1, name: "app.apk", state: "uploaded" }] }]))));
    await expect(syncReleaseDownloads()).rejects.toThrow();
    expect(m.bulkWrite).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
