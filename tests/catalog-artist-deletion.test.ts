import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose, { Types } from "mongoose";

const m = vi.hoisted(() => ({ artist: vi.fn(), deleteArtist: vi.fn(), album: vi.fn(), track: vi.fn(), submissions: vi.fn(), follows: vi.fn(), enqueue: vi.fn(), cleanup: vi.fn(), audit: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/lib/storage/cleanup", () => ({ enqueueStorageCleanup: m.enqueue, processStorageCleanup: m.cleanup }));
vi.mock("@/lib/storage/r2", () => ({ createPrivateAudioReadUrl: vi.fn() }));
vi.mock("@/models/artist", () => ({ ArtistModel: { findById: m.artist, deleteOne: m.deleteArtist } }));
vi.mock("@/models/album", () => ({ AlbumModel: { exists: m.album } }));
vi.mock("@/models/track", () => ({ TrackModel: { exists: m.track } }));
vi.mock("@/models/submission", () => ({ SubmissionModel: { updateMany: m.submissions } }));
vi.mock("@/models/follow", () => ({ FollowModel: { deleteMany: m.follows } }));
vi.mock("@/models/audit-log", () => ({ AuditLogModel: { create: m.audit } }));
import { deleteAdminCatalogEntity } from "@/lib/catalog/admin-service";

function query(value: unknown) { const q = { select: () => q, session: () => q, lean: async () => value }; return q; }

describe("catalog artist deletion", () => {
  const id = new Types.ObjectId();
  const actorId = new Types.ObjectId();
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(mongoose, "startSession").mockResolvedValue({ withTransaction: async (fn: () => Promise<void>) => fn(), endSession: async () => {} } as mongoose.ClientSession);
    m.artist.mockReturnValue(query({ status: "HIDDEN", artworkObjectKey: "art" }));
    m.album.mockReturnValue({ session: async () => null });
    m.track.mockReturnValue({ session: async () => null });
    m.submissions.mockResolvedValue({ modifiedCount: 2 });
    m.deleteArtist.mockResolvedValue({ deletedCount: 1 });
    m.cleanup.mockResolvedValue({ failed: 0 });
  });
  it("detaches only the artist reference, preserving submission names and review timestamps", async () => {
    await deleteAdminCatalogEntity({ entity: "artists", id: id.toString(), actorId: actorId.toString() });
    expect(m.submissions).toHaveBeenCalledWith({ artist: id }, { $set: { artist: null } }, expect.objectContaining({ session: expect.anything(), timestamps: false }));
    expect(m.deleteArtist).toHaveBeenCalledOnce();
    expect(m.audit).toHaveBeenCalledWith([expect.objectContaining({ summary: expect.stringContaining("2 submission references detached") })], expect.anything());
  });
  it.each(["album", "track"] as const)("keeps the artist and submission references when linked to an existing %s", async (kind) => {
    m[kind].mockReturnValue({ session: async () => ({ _id: new Types.ObjectId() }) });
    await expect(deleteAdminCatalogEntity({ entity: "artists", id: id.toString(), actorId: actorId.toString() })).rejects.toThrow();
    expect(m.submissions).not.toHaveBeenCalled();
    expect(m.deleteArtist).not.toHaveBeenCalled();
  });
  it("does not delete a published artist", async () => {
    m.artist.mockReturnValue(query({ status: "PUBLISHED" }));
    await expect(deleteAdminCatalogEntity({ entity: "artists", id: id.toString(), actorId: actorId.toString() })).rejects.toThrow("Hide a published record first");
    expect(m.submissions).not.toHaveBeenCalled();
  });
});
