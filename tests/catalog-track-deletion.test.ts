import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose, { Types } from "mongoose";
const m = vi.hoisted(() => ({ findTrack: vi.fn(), deleteTrack: vi.fn(), report: vi.fn(), playlists: vi.fn(), favorites: vi.fn(), history: vi.fn(), lyrics: vi.fn(), states: vi.fn(), stateUpdate: vi.fn(), submissions: vi.fn(), submissionUpdate: vi.fn(), enqueue: vi.fn(), cleanup: vi.fn(), audit: vi.fn(), connect: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: m.connect }));
vi.mock("@/lib/storage/cleanup", () => ({ enqueueStorageCleanup: m.enqueue, processStorageCleanup: m.cleanup }));
vi.mock("@/lib/storage/r2", () => ({ createPrivateAudioReadUrl: vi.fn() }));
vi.mock("@/models/track", () => ({ TrackModel: { findById: m.findTrack, deleteOne: m.deleteTrack } }));
vi.mock("@/models/copyright-report", () => ({ CopyrightReportModel: { exists: m.report } }));
vi.mock("@/models/playlist", () => ({ PlaylistModel: { find: m.playlists } }));
vi.mock("@/models/favorite", () => ({ FavoriteModel: { deleteMany: m.favorites } }));
vi.mock("@/models/listening-history", () => ({ ListeningHistoryModel: { deleteMany: m.history } }));
vi.mock("@/models/lyric", () => ({ LyricModel: { deleteMany: m.lyrics } }));
vi.mock("@/models/user-player-state", () => ({ UserPlayerStateModel: { find: m.states, updateOne: m.stateUpdate } }));
vi.mock("@/models/submission", () => ({ SubmissionModel: { find: m.submissions, updateMany: m.submissionUpdate } }));
vi.mock("@/models/audit-log", () => ({ AuditLogModel: { create: m.audit } }));
vi.mock("@/models/album", () => ({ AlbumModel: {} }));
vi.mock("@/models/artist", () => ({ ArtistModel: {} }));
vi.mock("@/models/album-favorite", () => ({ AlbumFavoriteModel: {} }));
vi.mock("@/models/follow", () => ({ FollowModel: {} }));
import { deleteAdminCatalogEntity } from "@/lib/catalog/admin-service";
function query(value: unknown) { const q = { select: () => q, session: () => q, lean: async () => value }; return q; }

describe("catalog track deletion orchestration", () => {
  const id = new Types.ObjectId();
  const actorId = new Types.ObjectId();
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(mongoose, "startSession").mockResolvedValue({ withTransaction: async (fn: () => Promise<void>) => fn(), endSession: async () => {} } as mongoose.ClientSession);
    m.findTrack.mockReturnValue(query({ status: "PUBLISHED", mediaObjectKey: "audio", artworkObjectKey: "art" }));
    m.report.mockReturnValue({ session: async () => null });
    m.playlists.mockReturnValue(query([]));
    m.states.mockReturnValue(query([{ _id: new Types.ObjectId(), tracks: [id], currentIndex: 0, positionSeconds: 22 }]));
    m.submissions.mockReturnValue(query([{ audioObjectKey: "audio", artworkObjectKey: "old-art", uploadObjectKey: "upload-staging/u/s/audio" }]));
    m.deleteTrack.mockResolvedValue({ deletedCount: 1 });
    m.cleanup.mockResolvedValue({ deleted: 2, retained: 0, failed: 0 });
  });
  it("removes linked database records and queues current, old and staging objects in the transaction", async () => {
    await deleteAdminCatalogEntity({ entity: "tracks", id: id.toString(), actorId: actorId.toString() });
    expect(m.favorites).toHaveBeenCalledOnce(); expect(m.history).toHaveBeenCalledOnce(); expect(m.lyrics).toHaveBeenCalledOnce();
    expect(m.stateUpdate).toHaveBeenCalledWith(expect.anything(), { $set: { tracks: [], currentIndex: 0, positionSeconds: 0 } }, expect.anything());
    expect(m.enqueue).toHaveBeenCalledWith(expect.arrayContaining(["audio", "art", "old-art", "upload-staging/u/s/audio"]), expect.anything());
    expect(m.deleteTrack).toHaveBeenCalledWith(expect.objectContaining({ status: "PUBLISHED" }), expect.anything());
    expect(m.cleanup).toHaveBeenCalledOnce();
  });
  it("does not change or hide a published track if a rights report blocks deletion", async () => {
    m.report.mockReturnValue({ session: async () => ({ _id: "report" }) });
    await expect(deleteAdminCatalogEntity({ entity: "tracks", id: id.toString(), actorId: actorId.toString() })).rejects.toThrow("copyright report");
    expect(m.deleteTrack).not.toHaveBeenCalled(); expect(m.enqueue).not.toHaveBeenCalled(); expect(m.cleanup).not.toHaveBeenCalled();
  });
});
