import { beforeEach, describe, expect, it, vi } from "vitest";

// The store persists to localStorage; give the node test environment an in-memory one.
vi.hoisted(() => {
  const items = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, String(value)),
      removeItem: (key: string) => void items.delete(key),
      clear: () => items.clear(),
      key: (index: number) => [...items.keys()][index] ?? null,
      get length() { return items.size; },
    },
  });
});

import { usePlayerStore } from "@/lib/player/store";
import type { PlayerTrack } from "@/lib/player/types";

function track(id: string): PlayerTrack {
  return {
    id,
    slug: id,
    title: `Track ${id}`,
    language: "English",
    durationSeconds: 180,
    primaryArtist: { name: "Test Artist", slug: "test-artist" },
  };
}

function load(ids: string[], currentIndex: number) {
  usePlayerStore.setState({ queue: ids.map(track), currentIndex, positionSeconds: 42, playing: false, updatedAt: 10, serverUpdatedAt: 5, syncedUserId: null });
}

const order = () => usePlayerStore.getState().queue.map((item) => item.id);

describe("player store queue actions", () => {
  beforeEach(() => usePlayerStore.getState().resetPlayer());

  it("plays a queue entry from the start, or resumes the current one", () => {
    load(["a", "b", "c"], 0);
    usePlayerStore.getState().playIndex(2);
    expect(usePlayerStore.getState()).toMatchObject({ currentIndex: 2, positionSeconds: 0, playing: true });

    usePlayerStore.setState({ positionSeconds: 30 });
    usePlayerStore.getState().playIndex(2);
    expect(usePlayerStore.getState().positionSeconds).toBe(30);

    usePlayerStore.getState().playIndex(9);
    expect(usePlayerStore.getState().currentIndex).toBe(2);
  });

  it("moves a later entry to play right after the current recording", () => {
    load(["a", "b", "c", "d"], 1);
    usePlayerStore.getState().moveToPlayNext(3);
    expect(order()).toEqual(["a", "b", "d", "c"]);
    expect(usePlayerStore.getState().currentIndex).toBe(1);
  });

  it("moves an earlier entry after the current recording and keeps the current one playing", () => {
    load(["a", "b", "c", "d"], 2);
    usePlayerStore.getState().moveToPlayNext(0);
    expect(order()).toEqual(["b", "c", "a", "d"]);
    expect(usePlayerStore.getState().queue[usePlayerStore.getState().currentIndex]?.id).toBe("c");
  });

  it("ignores moves that would not change anything", () => {
    load(["a", "b", "c"], 0);
    const before = usePlayerStore.getState().updatedAt;
    usePlayerStore.getState().moveToPlayNext(1);
    usePlayerStore.getState().moveToPlayNext(0);
    expect(order()).toEqual(["a", "b", "c"]);
    expect(usePlayerStore.getState().updatedAt).toBe(before);
  });

  it("adopts a device queue for a newly signed-in account so the local queue wins the next sync", () => {
    load(["a", "b"], 1);
    usePlayerStore.getState().adoptSyncedUser("user-1", 500);
    const state = usePlayerStore.getState();
    expect(state.syncedUserId).toBe("user-1");
    expect(order()).toEqual(["a", "b"]);
    expect(state.serverUpdatedAt).toBeLessThan(state.updatedAt);
  });
});
