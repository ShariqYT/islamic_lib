import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ find: vi.fn(), sign: vi.fn() }));
vi.mock("@/lib/catalog/service", () => ({ getPublishedTrackArtworkBySlug: mocks.find }));
vi.mock("@/lib/storage/r2", () => ({ createPrivateAudioReadUrl: mocks.sign }));
import { GET } from "@/app/api/catalog/tracks/[slug]/artwork/route";

const context = { params: Promise.resolve({ slug: "recording" }) };
beforeEach(() => { vi.resetAllMocks(); });
describe("published artwork delivery", () => {
  it("briefly caches only a successful published artwork redirect, shorter than its signature", async () => {
    mocks.find.mockResolvedValue({ artworkObjectKey: "private/cover.jpg" });
    mocks.sign.mockResolvedValue("https://storage.example/temporary-signature");
    const response = await GET(new Request("https://example.com/artwork"), context);
    expect(mocks.find).toHaveBeenCalledWith("recording");
    expect(mocks.sign).toHaveBeenCalledWith("private/cover.jpg", 300);
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://storage.example/temporary-signature");
    expect(response.headers.get("cache-control")).toBe("public, max-age=0, must-revalidate");
    expect(response.headers.get("vercel-cdn-cache-control")).toBe("public, s-maxage=30");
  });
  it("never caches missing, unpublished or failed artwork", async () => {
    mocks.find.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("offline"));
    for (const status of [404, 503]) {
      const response = await GET(new Request("https://example.com/artwork"), context);
      expect(response.status).toBe(status);
      expect(response.headers.get("cache-control")).toContain("no-store");
      expect(response.headers.has("vercel-cdn-cache-control")).toBe(false);
    }
    expect(mocks.sign).not.toHaveBeenCalled();
  });
});
