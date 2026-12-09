import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ permission: vi.fn(), list: vi.fn() }));
vi.mock("@/lib/auth/require-permission", () => ({ requirePermission: mocks.permission }));
vi.mock("@/lib/library/service", () => ({ listPlaylists: mocks.list, createPlaylist: vi.fn() }));
vi.mock("@/lib/api/errors", () => ({ apiErrorResponse: () => Response.json({ error: "Denied" }, { status: 403 }) }));
import { GET } from "@/app/api/library/playlists/route";

const track = "507f1f77bcf86cd799439011";
describe("playlist membership lookup", () => {
  beforeEach(() => { vi.resetAllMocks(); mocks.permission.mockResolvedValue({ id: "owner" }); mocks.list.mockResolvedValue({ items: [{ id: "playlist", containsTrack: true }] }); });
  it("queries the authenticated owner's playlists with a validated track id", async () => {
    const response = await GET(new Request(`https://example.com/api/library/playlists?page=2&trackId=${track}`));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(mocks.permission).toHaveBeenCalledWith("library:manage-own", expect.any(Request));
    expect(mocks.list).toHaveBeenCalledWith("owner", 2, 24, track);
    expect(await response.json()).toEqual({ items: [{ id: "playlist", containsTrack: true }] });
  });
  it("rejects invalid track ids before a database query", async () => {
    expect((await GET(new Request("https://example.com/api/library/playlists?trackId=no"))).status).toBe(400);
    expect(mocks.list).not.toHaveBeenCalled();
  });
  it("preserves regular playlist listing without a track", async () => {
    await GET(new Request("https://example.com/api/library/playlists"));
    expect(mocks.list).toHaveBeenCalledWith("owner", 1, 24, undefined);
  });
});
