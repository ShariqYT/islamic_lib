import { describe, expect, it, vi } from "vitest";
vi.mock("../apps/desktop/src/services/api", () => ({ listServerFavorites: vi.fn(), getPlayerState: vi.fn(), apiTrackToTrack: vi.fn() }));
vi.mock("../apps/desktop/src/stores/player", () => ({ usePlayer: {} }));
import { fetchAllAccountFavorites } from "../apps/desktop/src/services/manual-favorites-sync";
import type { ApiTrack, Paged } from "../apps/desktop/src/services/api";

const item = (id: string) => ({ track: { id } as ApiTrack });
describe("manual favorites refresh", () => {
  it("fetches every page and deduplicates overlapping results", async () => {
    const fetch = vi.fn(async (page: number, limit: number): Promise<Paged<{ track: ApiTrack }>> => ({ page, limit, total: 3, pages: 2, items: page === 1 ? [item("a"), item("b")] : [item("b"), item("c")] }));
    const result = await fetchAllAccountFavorites(fetch);
    expect(result.map((track) => track.id)).toEqual(["a", "b", "c"]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("does not return a partial list on a later page failure", async () => {
    const fetch = vi.fn(async (page: number, limit: number): Promise<Paged<{ track: ApiTrack }>> => {
      if (page === 2) throw new Error("Offline");
      return { page, limit, total: 2, pages: 2, items: [item("a")] };
    });
    await expect(fetchAllAccountFavorites(fetch)).rejects.toThrow("Offline");
  });
  it("rejects invalid pagination", async () => {
    await expect(fetchAllAccountFavorites(async () => ({ page: 1, limit: 50, total: 0, pages: 1001, items: [] }))).rejects.toThrow("invalid favorites list");
  });
});
