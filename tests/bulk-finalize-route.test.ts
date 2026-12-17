import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ permission: vi.fn(), origin: vi.fn(), connect: vi.fn(), release: vi.fn(), after: vi.fn(), process: vi.fn() }));
vi.mock("next/server", () => ({ after: m.after }));
vi.mock("@/lib/auth/require-permission", () => ({ requirePermission: m.permission }));
vi.mock("@/lib/auth/same-origin", () => ({ sameOriginFailureResponse: m.origin }));
vi.mock("@/lib/api/errors", () => ({ apiErrorResponse: () => new Response(null, { status: 403 }) }));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: m.connect }));
vi.mock("@/lib/email/bulk-notifications", () => ({ releaseBulkNotifications: m.release }));
vi.mock("@/lib/email/outbox", () => ({ processNotificationEmailOutbox: m.process }));
import { POST } from "@/app/api/notifications/bulk-finalize/route";
const id = "507f1f77bcf86cd799439011";
const request = (body: unknown) => new Request("https://example.com/api/notifications/bulk-finalize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
describe("bulk summary finalization", () => {
  beforeEach(() => { vi.resetAllMocks(); m.permission.mockResolvedValue({ id }); m.origin.mockReturnValue(null); m.process.mockResolvedValue({}); });
  it.each([ ["submission", "creator:manage-own"], ["approval", "submission:review"] ] as const)("authorizes and releases %s batches", async (type, permission) => {
    expect((await POST(request({ batchId: id, type }))).status).toBe(200);
    expect(m.permission).toHaveBeenCalledWith(permission, expect.any(Request));
    expect(m.release).toHaveBeenCalledWith(id, id, type);
    expect(m.after).toHaveBeenCalledOnce();
    await m.after.mock.calls[0][0]();
    expect(m.process).toHaveBeenCalledWith(25, { ownerId: id, batchId: id, type });
  });
  it("rejects bad origins and identifiers without releasing anything", async () => {
    m.origin.mockReturnValue(new Response(null, { status: 403 }));
    expect((await POST(request({ batchId: id, type: "submission" }))).status).toBe(403);
    m.origin.mockReturnValue(null);
    expect((await POST(request({ batchId: "bad", type: "approval" }))).status).toBe(400);
    expect(m.release).not.toHaveBeenCalled();
  });
});
