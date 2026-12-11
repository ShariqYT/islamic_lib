import mongoose, { Types } from "mongoose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ findOne: vi.fn(), findOneAndUpdate: vi.fn(), userFind: vi.fn(), notificationUpdate: vi.fn(), auditCreate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/submission", () => ({ SubmissionModel: { findOne: m.findOne, findOneAndUpdate: m.findOneAndUpdate } }));
vi.mock("@/models/notification", () => ({ NotificationModel: { updateOne: m.notificationUpdate } }));
vi.mock("@/models/user", () => ({ UserModel: { find: m.userFind } }));
vi.mock("@/models/audit-log", () => ({ AuditLogModel: { create: m.auditCreate } }));
vi.mock("@/models/track", () => ({ TrackModel: {} }));
vi.mock("@/models/lyric", () => ({ LyricModel: {} }));
vi.mock("@/models/artist", () => ({ ArtistModel: {} }));
vi.mock("@/models/album", () => ({ AlbumModel: {} }));
vi.mock("@/models/playlist", () => ({ PlaylistModel: {} }));
vi.mock("@/lib/auth/rate-limit", () => ({ consumeAuthAttempt: vi.fn() }));
vi.mock("@/lib/config/r2", () => ({ getR2Environment: vi.fn() }));
vi.mock("@/lib/storage/r2", () => ({ copyPrivateAudioObject: vi.fn(), createPrivateAudioReadUrl: vi.fn(), createPrivateAudioUploadUrl: vi.fn(), deletePrivateAudioObject: vi.fn(), verifyPrivateArtworkUpload: vi.fn(), verifyPrivateAudioUpload: vi.fn() }));
import { completeSubmissionUpload } from "@/lib/submissions/service";
function query(value: unknown) { const q = { select: vi.fn(), session: vi.fn(), lean: vi.fn(async () => value) }; q.select.mockReturnValue(q); q.session.mockReturnValue(q); return q; }
describe("bulk submission emails", () => {
  const uploader = new Types.ObjectId(); const admin = new Types.ObjectId(); const moderator = new Types.ObjectId();
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(mongoose, "startSession").mockResolvedValue({ withTransaction: async (fn: () => Promise<void>) => fn(), endSession: async () => {} } as unknown as mongoose.ClientSession);
    m.userFind.mockReturnValue(query([{ _id: uploader }, { _id: admin }, { _id: moderator }]));
    m.findOneAndUpdate.mockReturnValue(query(null));
    m.notificationUpdate.mockResolvedValue({ upsertedCount: 1 });
  });
  afterEach(() => vi.restoreAllMocks());
  it("queues a receipt and review category per recipient without per-recording emails", async () => {
    const batch = new Types.ObjectId().toString(); const submissionId = new Types.ObjectId().toString();
    m.findOne.mockReturnValue(query({ uploader, title: "Track", artistName: "Artist", status: "PENDING", audioObjectKey: "audio", audioContentType: "audio/mpeg", audioSizeBytes: 10000, durationSeconds: 10 }));
    await completeSubmissionUpload(uploader.toString(), submissionId, batch);
    // Uploader receives a receipt and (if a reviewer) a review notification; admin and moderator receive review notifications.
    expect(m.notificationUpdate).toHaveBeenCalledTimes(8);
    const individual = m.notificationUpdate.mock.calls.filter(call => call[1].$setOnInsert?.dedupeKey?.startsWith("submission:"));
    const groups = m.notificationUpdate.mock.calls.filter(call => call[1].$setOnInsert?.dedupeKey?.startsWith("bulk:"));
    expect(individual).toHaveLength(4);
    const uploaderKeys = individual.filter(call => call[0].user.equals(uploader)).map(call => call[0].dedupeKey);
    expect(new Set(uploaderKeys).size).toBe(2);
    expect(individual.every(call => call[1].$setOnInsert.emailState === "NOT_QUEUED" && call[1].$setOnInsert.inAppHidden === true)).toBe(true);
    expect(groups.every(call => !call[1].$setOnInsert.inAppHidden)).toBe(true);
    expect(groups.map(call => call[1].$setOnInsert.kind)).toEqual(["SUBMISSION_RECEIVED", "SUBMISSION_REVIEW", "SUBMISSION_REVIEW", "SUBMISSION_REVIEW"]);
    expect(groups.every(call => call[1].$setOnInsert.emailBatchId === batch)).toBe(true);
  });
  it("does not add duplicate batch entries when a completion is retried", async () => {
    m.notificationUpdate.mockResolvedValue({ upsertedCount: 0 });
    m.findOne.mockReturnValue(query({ uploader, title: "Track", artistName: "Artist", status: "PENDING", audioObjectKey: "audio", audioContentType: "audio/mpeg", audioSizeBytes: 10000, durationSeconds: 10 }));
    await completeSubmissionUpload(uploader.toString(), new Types.ObjectId().toString(), new Types.ObjectId().toString());
    expect(m.notificationUpdate).toHaveBeenCalledTimes(4);
    expect(m.notificationUpdate.mock.calls.every(call => !call[1].$addToSet)).toBe(true);
  });
  it("keeps single-upload notification emails unchanged", async () => {
    m.findOne.mockReturnValue(query({ uploader, title: "Track", artistName: "Artist", status: "PENDING", audioObjectKey: "audio", audioContentType: "audio/mpeg", audioSizeBytes: 10000, durationSeconds: 10 }));
    await completeSubmissionUpload(uploader.toString(), new Types.ObjectId().toString());
    expect(m.notificationUpdate).toHaveBeenCalledTimes(4);
    expect(m.notificationUpdate.mock.calls.every(call => call[1].$setOnInsert.emailState === "QUEUED" && call[1].$setOnInsert.inAppHidden === false)).toBe(true);
  });
});
