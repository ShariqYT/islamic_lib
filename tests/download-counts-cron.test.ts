import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ authorize: vi.fn(), sync: vi.fn() }));
vi.mock("@/lib/cron/authorization", () => ({ authorizeCronRequest: m.authorize }));
vi.mock("@/lib/stats/downloads", () => ({ syncReleaseDownloads: m.sync }));
vi.mock("@/lib/api/errors", () => ({ apiErrorResponse: () => Response.json({ error: "Unavailable" }, { status: 500 }) }));
import { GET } from "@/app/api/cron/download-counts/route";
const request = () => new Request("https://example.com/api/cron/download-counts");
describe("scheduled download-count sync", () => {
  beforeEach(() => vi.resetAllMocks());
  it.each([["misconfigured", 503], ["unauthorized", 401]] as const)("does not sync if %s", async (authorization, status) => {
    m.authorize.mockReturnValue(authorization);
    const response = await GET(request());
    expect(response.status).toBe(status);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(m.sync).not.toHaveBeenCalled();
  });
  it("runs only the download sync for an authorized request", async () => {
    m.authorize.mockReturnValue("authorized"); m.sync.mockResolvedValue({ assets: 2 });
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ assets: 2 });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(m.sync).toHaveBeenCalledOnce();
  });
  it("returns an error if sync fails", async () => {
    m.authorize.mockReturnValue("authorized"); m.sync.mockRejectedValue(new Error("unavailable"));
    expect((await GET(request())).status).toBe(500);
  });
});
