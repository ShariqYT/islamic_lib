import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ origin: vi.fn(), limit: vi.fn(), connect: vi.fn(), init: vi.fn(), update: vi.fn(), remove: vi.fn() }));
vi.mock("@/lib/auth/same-origin", () => ({ sameOriginFailureResponse: m.origin }));
vi.mock("@/lib/auth/rate-limit", () => ({ consumeAuthAttempt: m.limit }));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: m.connect }));
vi.mock("@/models/website-visitor", () => ({ WebsiteVisitorModel: { init: m.init, updateOne: m.update, deleteOne: m.remove } }));
import { POST, DELETE } from "@/app/api/stats/visitor/route";
const token = "71d23ec4-abcd-4abc-8abc-123456789abc";
function request(method: string, body: unknown = { token }, headers: Record<string, string> = {}) {
  return new Request("https://example.com/api/stats/visitor", { method, headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
}
describe("anonymous browser counter", () => {
  beforeEach(() => { vi.resetAllMocks(); m.origin.mockReturnValue(null); m.limit.mockResolvedValue(true); });
  it("rejects other origins and invalid tokens before database writes", async () => {
    m.origin.mockReturnValue(new Response(null, { status: 403 }));
    expect((await POST(request("POST"))).status).toBe(403);
    m.origin.mockReturnValue(null);
    expect((await POST(request("POST", { token: "bad" }))).status).toBe(400);
    expect(m.update).not.toHaveBeenCalled();
  });
  it("respects browser privacy signals", async () => {
    expect((await POST(request("POST", { token }, { "Sec-GPC": "1" }))).status).toBe(204);
    expect((await POST(request("POST", { token }, { DNT: "1" }))).status).toBe(204);
    expect(m.update).not.toHaveBeenCalled();
  });
  it("uses a hashed token and an upsert to avoid counting the same browser twice", async () => {
    expect((await POST(request("POST"))).status).toBe(204);
    const [filter, update, options] = m.update.mock.calls[0];
    expect(filter.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(filter.tokenHash).not.toContain(token);
    expect(update.$setOnInsert.tokenHash).toBe(filter.tokenHash);
    expect(options).toEqual({ upsert: true });
  });
  it("allows removing the browser record and limits abuse", async () => {
    expect((await DELETE(request("DELETE"))).status).toBe(204);
    expect(m.remove).toHaveBeenCalledOnce();
    m.limit.mockResolvedValue(false);
    expect((await POST(request("POST"))).status).toBe(429);
    expect(m.update).not.toHaveBeenCalled();
  });
});
