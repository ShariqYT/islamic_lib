import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ permission: vi.fn(), origin: vi.fn(), rate: vi.fn(), connect: vi.fn(), find: vi.fn(), send: vi.fn() }));
vi.mock("@/lib/api/errors", () => ({ apiErrorResponse: () => Response.json({ error: "Denied" }, { status: 403 }) }));
vi.mock("@/lib/auth/require-permission", () => ({ requirePermission: m.permission }));
vi.mock("@/lib/auth/same-origin", () => ({ sameOriginFailureResponse: m.origin }));
vi.mock("@/lib/auth/rate-limit", () => ({ consumeAuthAttempt: m.rate }));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: m.connect }));
vi.mock("@/lib/email/verification", () => ({ sendNotificationEmail: m.send }));
vi.mock("@/models/user", () => ({ UserModel: { findOne: m.find } }));
import { POST } from "@/app/api/admin/notifications/test-bulk-email/route";
const request = () => new Request("https://example.com/api/admin/notifications/test-bulk-email", { method: "POST" });
describe("temporary bulk email test", () => {
  beforeEach(() => {
    vi.resetAllMocks(); m.origin.mockReturnValue(null); m.permission.mockResolvedValue({ id: "admin-id" }); m.rate.mockResolvedValue(true);
    m.find.mockReturnValue({ select: () => ({ lean: async () => ({ email: "admin@example.com", name: "Admin" }) }) });
    m.send.mockResolvedValue(undefined);
  });
  it("sends two labeled samples only to the authenticated verified admin", async () => {
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ submission: { accepted: true }, approval: { accepted: true } });
    expect(m.permission).toHaveBeenCalledWith("users:manage", expect.any(Request));
    expect(m.find).toHaveBeenCalledWith({ _id: "admin-id", status: "ACTIVE", emailVerifiedAt: { $type: "date" } });
    expect(m.send).toHaveBeenCalledTimes(2);
    for (const [input] of m.send.mock.calls) { expect(input.email).toBe("admin@example.com"); expect(input.title).toMatch(/^TEST:/); expect(input.batchItems).toHaveLength(2); }
    expect(m.send.mock.calls[0][0].notificationId).not.toBe(m.send.mock.calls[1][0].notificationId);
  });
  it("reports partial failure without exposing raw SMTP errors", async () => {
    m.send.mockResolvedValueOnce(undefined).mockRejectedValueOnce({ code: "E-AUTH", message: "private" });
    const data = await (await POST(request())).json();
    expect(data).toEqual({ submission: { accepted: true }, approval: { accepted: false, error: "E-AUTH" } });
  });
  it("rejects invalid origins and enforces the rate limit", async () => {
    m.origin.mockReturnValueOnce(new Response(null, { status: 403 }));
    expect((await POST(request())).status).toBe(403);
    m.rate.mockResolvedValue(false);
    expect((await POST(request())).status).toBe(429);
    expect(m.send).not.toHaveBeenCalled();
  });
});
