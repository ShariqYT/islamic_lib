import { beforeEach, describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ permission: vi.fn(), limit: vi.fn(), track: vi.fn(), translate: vi.fn(), configured: vi.fn() }));
vi.mock("@/lib/auth/require-permission", () => ({ requirePermission: mocks.permission }));
vi.mock("@/lib/auth/rate-limit", () => ({ consumeAuthAttempt: mocks.limit }));
vi.mock("@/lib/catalog/service", () => ({ getPublishedTrackBySlug: mocks.track }));
vi.mock("@/lib/api/errors", () => ({ apiErrorResponse: (error: { status?: number }) => Response.json({ error: "Denied" }, { status: error.status || 500 }) }));
vi.mock("@/lib/translation/provider", () => ({ translationConfigured: mocks.configured, translateBatch: mocks.translate, TranslationError: class extends Error { constructor(public status: number, message: string) { super(message); } } }));
import { POST } from "@/app/api/translate/route";
const request = (body: unknown) => new Request("https://example.test/api/translate", { method: "POST", headers: { Origin: "https://example.test", "Content-Type": "application/json" }, body: JSON.stringify(body) });
beforeEach(() => {
  vi.clearAllMocks(); mocks.permission.mockResolvedValue({ id: "test-user" }); mocks.limit.mockResolvedValue(true); mocks.configured.mockReturnValue(true);
  mocks.track.mockResolvedValue({ lyrics: { language: "Arabic", lines: [{ text: "مرحبا" }] } }); mocks.translate.mockResolvedValue(["नमस्ते"]);
});
describe("guarded translation route", () => {
  it("requires account permission before contacting the provider", async () => {
    mocks.permission.mockRejectedValue({ status: 401 });
    expect((await POST(request({ scope: "lyrics", target: "hi", slug: "test", batch: 0 }))).status).toBe(401);
    expect(mocks.translate).not.toHaveBeenCalled();
  });
  it("reports disabled configuration without altering originals", async () => {
    mocks.configured.mockReturnValue(false);
    expect((await POST(request({ scope: "lyrics", target: "hi", slug: "test", batch: 0 }))).status).toBe(503);
    expect(mocks.track).not.toHaveBeenCalled();
  });
  it("rejects arbitrary prompts, unknown languages and oversized requests", async () => {
    for (const body of [{ scope: "lyrics", target: "xx", batch: 0 }, { scope: "interface", target: "hi", batch: 0, prompt: "anything" }]) expect((await POST(request(body))).status).toBe(400);
    expect((await POST(request({ text: "x".repeat(3000) }))).status).toBe(413);
    expect(mocks.translate).not.toHaveBeenCalled();
  });
  it("enforces quota and published-source lookup", async () => {
    mocks.limit.mockResolvedValue(false);
    expect((await POST(request({ scope: "lyrics", slug: "test", target: "hi", batch: 0 }))).status).toBe(429);
    mocks.limit.mockResolvedValue(true); mocks.track.mockResolvedValue(null);
    expect((await POST(request({ scope: "lyrics", slug: "test", target: "hi", batch: 0 }))).status).toBe(404);
    expect(mocks.translate).not.toHaveBeenCalled();
  });
  it("returns revision-bound output from approved source text only", async () => {
    const response = await POST(request({ scope: "lyrics", slug: "test", target: "hi", batch: 0 }));
    expect(response.status).toBe(200); expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toMatchObject({ lines: ["नमस्ते"], totalBatches: 1, generated: true });
    expect(mocks.translate).toHaveBeenCalledWith(["مرحبا"], "hi", "ar");
  });
  it("uses English as the source language for an interface preview", async () => {
    const response = await POST(request({ scope: "interface", target: "fr", batch: 0 }));
    expect(response.status).toBe(200);
    expect(mocks.translate).toHaveBeenCalledWith(expect.any(Array), "fr", "en");
  });
  it("rejects stale source revisions before translation", async () => {
    expect((await POST(request({ scope: "lyrics", slug: "test", target: "hi", batch: 0, revision: "0".repeat(64) }))).status).toBe(409);
    expect(mocks.translate).not.toHaveBeenCalled();
  });
});
