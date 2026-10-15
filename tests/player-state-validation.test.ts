import { describe, expect, it } from "vitest";
import { playerStateSchema } from "@/lib/validation/player-state";

const validState = {
  trackIds: ["507f1f77bcf86cd799439011", "507f191e810c19729de860ea"],
  currentIndex: 1,
  positionSeconds: 90,
  volume: 0.7,
  shuffle: false,
  repeat: "all" as const,
};

describe("cross-session player state validation", () => {
  it("accepts a bounded queue and controls", () => {
    expect(playerStateSchema.parse(validState)).toEqual(validState);
  });

  it("requires the current index to point into a non-empty queue", () => {
    expect(playerStateSchema.safeParse({ ...validState, currentIndex: 2 }).success).toBe(false);
  });

  it("requires empty queues to start at position zero", () => {
    expect(playerStateSchema.safeParse({ ...validState, trackIds: [], currentIndex: 0 }).success).toBe(false);
    expect(playerStateSchema.safeParse({ ...validState, trackIds: [], currentIndex: 0, positionSeconds: 0 }).success).toBe(true);
  });

  it("rejects invalid controls, too many tracks, and expiring media URLs", () => {
    expect(playerStateSchema.safeParse({ ...validState, volume: 1.1 }).success).toBe(false);
    expect(playerStateSchema.safeParse({ ...validState, repeat: "forever" }).success).toBe(false);
    expect(playerStateSchema.safeParse({ ...validState, trackIds: Array(501).fill(validState.trackIds[0]), currentIndex: 0 }).success).toBe(false);
    const persistedState = playerStateSchema.safeParse({ ...validState, audioUrl: "https://media.example/signed?expires=1" });
    expect(persistedState.success).toBe(true);
    if (persistedState.success) expect("audioUrl" in persistedState.data).toBe(false);
  });
});
