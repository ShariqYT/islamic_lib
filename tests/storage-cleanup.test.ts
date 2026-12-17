import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ connect: vi.fn(), insert: vi.fn(), find: vi.fn(), delTask: vi.fn(), update: vi.fn(), delObject: vi.fn(), track: vi.fn(), submission: vi.fn(), artist: vi.fn(), album: vi.fn(), playlist: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: m.connect }));
vi.mock("@/lib/storage/r2", () => ({ deletePrivateAudioObject: m.delObject }));
vi.mock("@/models/storage-cleanup", () => ({ StorageCleanupModel: { insertMany: m.insert, find: m.find, deleteOne: m.delTask, updateOne: m.update } }));
vi.mock("@/models/track", () => ({ TrackModel: { exists: m.track } }));
vi.mock("@/models/submission", () => ({ SubmissionModel: { exists: m.submission } }));
vi.mock("@/models/artist", () => ({ ArtistModel: { exists: m.artist } }));
vi.mock("@/models/album", () => ({ AlbumModel: { exists: m.album } }));
vi.mock("@/models/playlist", () => ({ PlaylistModel: { exists: m.playlist } }));
import { enqueueStorageCleanup, processStorageCleanup } from "@/lib/storage/cleanup";
import type { ClientSession } from "mongoose";

describe("durable storage cleanup", () => {
  beforeEach(() => { vi.resetAllMocks(); m.find.mockReturnValue({ select: () => ({ sort: () => ({ limit: () => ({ lean: async () => [{ _id: "1", key: "file", attempts: 0 }] }) }) }) }); });
  it("enqueues unique keys in the caller's transaction and delays staging objects", async () => {
    const session = {} as ClientSession;
    await enqueueStorageCleanup(["file", "file", "upload-staging/u/s/audio"], session);
    expect(m.insert).toHaveBeenCalledOnce();
    const [docs, options] = m.insert.mock.calls[0];
    expect(options).toEqual({ session });
    expect(docs).toHaveLength(2);
    expect(docs[1].notBefore.getTime() - docs[0].notBefore.getTime()).toBeGreaterThanOrEqual(14 * 60_000);
  });
  it("deletes an unreferenced object and completes its task", async () => {
    expect(await processStorageCleanup()).toEqual({ deleted: 1, retained: 0, failed: 0 });
    expect(m.delObject).toHaveBeenCalledWith("file");
    expect(m.delTask).toHaveBeenCalledWith({ _id: "1" });
  });
  it("keeps a shared object when any record still references it", async () => {
    m.album.mockResolvedValue({ _id: "album" });
    expect(await processStorageCleanup()).toEqual({ deleted: 0, retained: 1, failed: 0 });
    expect(m.delObject).not.toHaveBeenCalled();
    expect(m.delTask).toHaveBeenCalledOnce();
  });
  it("retains and reschedules failed tasks", async () => {
    m.delObject.mockRejectedValue(new Error("R2 down"));
    expect(await processStorageCleanup()).toEqual({ deleted: 0, retained: 0, failed: 1 });
    expect(m.delTask).not.toHaveBeenCalled();
    expect(m.update).toHaveBeenCalledWith({ _id: "1" }, expect.objectContaining({ $inc: { attempts: 1 } }));
  });
});
