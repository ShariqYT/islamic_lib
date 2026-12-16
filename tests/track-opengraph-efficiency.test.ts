import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ getTrack: vi.fn(), sign: vi.fn(), card: vi.fn() }));
vi.mock("@/lib/catalog/service", () => ({ getPublishedTrackForOg: mocks.getTrack }));
vi.mock("@/lib/storage/r2", () => ({ createPrivateAudioReadUrl: mocks.sign }));
vi.mock("@/lib/og/card", () => ({ ogCard: mocks.card, ogSize: { width: 1200, height: 630 }, previewText: (value: unknown) => value || null }));
import Image from "@/app/(site)/tracks/[slug]/opengraph-image";

beforeEach(() => { vi.resetAllMocks(); vi.unstubAllGlobals(); mocks.card.mockResolvedValue("image"); });
describe("track social image generation", () => {
  it("uses one validated track lookup for both metadata and artwork", async () => {
    mocks.getTrack.mockResolvedValue({ track: { title: "Track", language: "English", primaryArtist: { name: "Artist" } }, artworkObjectKey: "private/cover" });
    mocks.sign.mockResolvedValue("https://storage.example/temporary");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "image/png" } })));
    expect(await Image({ params: Promise.resolve({ slug: "one" }) })).toBe("image");
    expect(mocks.getTrack).toHaveBeenCalledTimes(1);
    expect(mocks.sign).toHaveBeenCalledWith("private/cover", 120);
    expect(mocks.card).toHaveBeenCalledWith(expect.objectContaining({ title: "Track", artwork: "data:image/png;base64,AQID" }));
  });
  it("does not cache a generic fallback when the catalog is unavailable", async () => {
    mocks.getTrack.mockRejectedValue(Error("database unavailable"));
    await Image({ params: Promise.resolve({ slug: "one" }) });
    expect(mocks.card).toHaveBeenCalledWith(expect.objectContaining({ cacheControl: "no-store" }));
    expect(mocks.sign).not.toHaveBeenCalled();
  });
});
