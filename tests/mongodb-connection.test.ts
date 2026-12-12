import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ connect: vi.fn(), uri: vi.fn(() => "mongodb://example.invalid/test") }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/config/env", () => ({ getMongoUri: mocks.uri }));
vi.mock("mongoose", () => ({ default: { connect: mocks.connect } }));

describe("MongoDB connection reuse", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    delete (globalThis as { mongooseCache?: unknown }).mongooseCache;
  });

  it("shares one bounded pool across concurrent calls in a process", async () => {
    let resolve!: (connection: unknown) => void;
    mocks.connect.mockReturnValue(new Promise((r) => { resolve = r; }));
    const { connectToDatabase } = await import("@/lib/db/connect");
    const first = connectToDatabase();
    const second = connectToDatabase();
    expect(mocks.connect).toHaveBeenCalledTimes(1);
    expect(mocks.connect).toHaveBeenCalledWith("mongodb://example.invalid/test", expect.objectContaining({ maxPoolSize: 5, minPoolSize: 0, maxConnecting: 2, maxIdleTimeMS: 30_000 }));
    const connection = { connection: { readyState: 1 } };
    resolve(connection);
    expect(await Promise.all([first, second])).toEqual([connection, connection]);
    expect(await connectToDatabase()).toBe(connection);
    expect(mocks.connect).toHaveBeenCalledTimes(1);
  });

  it("retries after a connection attempt fails", async () => {
    const connection = { connection: { readyState: 1 } };
    mocks.connect.mockRejectedValueOnce(new Error("unavailable")).mockResolvedValueOnce(connection);
    const { connectToDatabase } = await import("@/lib/db/connect");
    await expect(connectToDatabase()).rejects.toThrow("unavailable");
    expect(await connectToDatabase()).toBe(connection);
    expect(mocks.connect).toHaveBeenCalledTimes(2);
  });
});
