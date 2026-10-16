import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/worship/hisn/[id]/route";
const context = (id: string) => ({ params: Promise.resolve({ id }) });
afterEach(() => vi.unstubAllGlobals());
describe("Hisn chapter proxy", () => {
  it("rejects unknown IDs before contacting the provider", async () => {
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    expect((await GET(new Request("https://example.com"), context("999"))).status).toBe(404);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("validates and serves a provider response", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ Chapter: [{ ID: 33, ARABIC_TEXT: "سبحان ربي العظيم" }] })));
    vi.stubGlobal("fetch", fetcher);
    const response = await GET(new Request("https://example.com"), context("17"));
    expect(response.status).toBe(200);
    expect(fetcher.mock.calls[0][0]).toBe("https://www.hisnmuslim.com/api/en/17.json");
    expect((await response.json()).entries[0].ID).toBe(33);
  });
  it("gives a recoverable error when the source fails or changes shape", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{\"unexpected\":true}")));
    const response = await GET(new Request("https://example.com"), context("17"));
    expect(response.status).toBe(502);
    expect((await response.json()).error).toContain("Retry");
  });
});
