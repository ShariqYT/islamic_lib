import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ permission: vi.fn(), rate: vi.fn(), connect: vi.fn(), find: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/auth/require-permission", () => ({ requirePermission: mocks.permission }));
vi.mock("@/lib/auth/rate-limit", () => ({ consumeAuthAttempt: mocks.rate }));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: mocks.connect }));
vi.mock("@/lib/api/errors", () => ({ apiErrorResponse: () => new Response(JSON.stringify({ error: "access or server error" }), { status: 403, headers: { "Cache-Control": "no-store" } }) }));
vi.mock("@/models/user-desktop-sync", () => ({ UserDesktopSyncModel: { findOne: mocks.find, findOneAndUpdate: mocks.update, init: vi.fn().mockResolvedValue(undefined) } }));
import { GET, PUT } from "@/app/api/library/desktop-sync/route";
const userId = "507f1f77bcf86cd799439011";
const payload = () => ({ expectedUserId: userId, expectedRevision: 0, data: { version: 1, tracks: [], playlists: [], favorites: [], recentIds: [], insights: [], downloads: [], settings: { theme: "midnight", accent: "#b8a6ff", surfaceMaterial: "soft", appearanceMode: "dark", powerMode: "balanced", volume: 80, speed: 1, shuffle: false, repeatMode: "off", uiLanguage: "en" } } });
const put = (body: unknown) => new Request("https://example.com/api/library/desktop-sync", { method: "PUT", headers: { origin: "https://example.com", "content-type": "application/json" }, body: JSON.stringify(body) });
beforeEach(() => { vi.clearAllMocks(); mocks.permission.mockResolvedValue({ id: userId }); mocks.rate.mockResolvedValue(true); mocks.connect.mockResolvedValue(undefined); });
describe("desktop sync route", () => {
  it("returns only the authenticated user's no-store snapshot", async () => {
    mocks.find.mockReturnValue({ select: () => ({ lean: async () => null }) });
    const response = await GET(new Request("https://example.com/api/library/desktop-sync"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.json()).toMatchObject({ userId, revision: 0, data: null });
    expect(String(mocks.find.mock.calls[0]?.[0].user)).toBe(userId);
  });
  it("rejects a changed signed-in account before writing", async () => {
    const data = payload(); data.expectedUserId = "507f1f77bcf86cd799439012";
    expect((await PUT(put(data))).status).toBe(409);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("uses the authenticated user and expected revision for an atomic update", async () => {
    mocks.update.mockReturnValue({ lean: async () => ({ revision: 4 }) });
    const data = payload(); data.expectedRevision = 3;
    const response = await PUT(put(data));
    expect(response.status).toBe(200);
    expect(mocks.update.mock.calls[0]?.[0].revision).toBe(3);
    expect(String(mocks.update.mock.calls[0]?.[0].user)).toBe(userId);
    expect(mocks.update.mock.calls[0]?.[2].upsert).toBe(false);
  });
  it("reports a competing initial write and never retries with an overwrite", async () => {
    mocks.update.mockReturnValue({ lean: async () => { throw { code: 11000 }; } });
    expect((await PUT(put(payload()))).status).toBe(409);
    expect(mocks.update).toHaveBeenCalledTimes(1);
  });
  it("does not save path-bearing or oversized data", async () => {
    const data = payload(); Object.assign(data.data, { path: "C:\\private\\audio.mp3" });
    expect((await PUT(put(data))).status).toBe(400);
    const huge = payload(); huge.data.settings.accent = "x".repeat(600_000);
    expect((await PUT(put(huge))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("does not read or write when permission is denied", async () => {
    mocks.permission.mockRejectedValue(new Error("denied"));
    expect((await PUT(put(payload()))).status).toBe(403);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.rate).not.toHaveBeenCalled();
  });
});
