import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ origin: vi.fn(), permission: vi.fn(), sync: vi.fn() }));
vi.mock("@/lib/auth/same-origin", () => ({ sameOriginFailureResponse: m.origin }));
vi.mock("@/lib/auth/require-permission", () => ({ requirePermission: m.permission }));
vi.mock("@/lib/stats/downloads", () => ({ syncReleaseDownloads: m.sync }));
vi.mock("@/lib/api/errors", () => ({ apiErrorResponse: () => Response.json({ error: "Unavailable" }, { status: 403 }) }));
import { POST } from "@/app/api/admin/stats/sync/route";
const request = () => new Request("https://example.com/api/admin/stats/sync", { method: "POST" });
describe("download stats refresh authorization", () => {
  beforeEach(() => { vi.resetAllMocks(); m.origin.mockReturnValue(null); });
  it("checks origin and catalog permission before contacting GitHub", async () => {
    m.origin.mockReturnValue(new Response(null, { status: 403 }));
    expect((await POST(request())).status).toBe(403);
    expect(m.permission).not.toHaveBeenCalled();
    m.origin.mockReturnValue(null); m.permission.mockRejectedValue(new Error("denied"));
    expect((await POST(request())).status).toBe(403);
    expect(m.sync).not.toHaveBeenCalled();
    m.permission.mockResolvedValue({}); m.sync.mockResolvedValue({ assets: 2 });
    expect((await POST(request())).status).toBe(200);
    expect(m.permission).toHaveBeenCalledWith("catalog:manage", expect.any(Request));
    expect(m.sync).toHaveBeenCalledOnce();
  });
});
