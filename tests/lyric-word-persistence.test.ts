import mongoose, { Types } from "mongoose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serializeLyricsWithWordTimes } from "@/lib/lyrics/editor";
import { submissionUploadSchema } from "@/lib/validation/submission";

const m = vi.hoisted(() => ({ submissionCreate: vi.fn(), submissionFind: vi.fn(), submissionUpdate: vi.fn(), lyricCreate: vi.fn(), trackCreate: vi.fn(), artistFind: vi.fn(), auditCreate: vi.fn(), notificationUpdate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/submission", () => ({ SubmissionModel: { create: m.submissionCreate, findById: m.submissionFind, updateOne: m.submissionUpdate } }));
vi.mock("@/models/lyric", () => ({ LyricModel: { create: m.lyricCreate } }));
vi.mock("@/models/track", () => ({ TrackModel: { create: m.trackCreate } }));
vi.mock("@/models/artist", () => ({ ArtistModel: { findOne: m.artistFind } }));
vi.mock("@/models/album", () => ({ AlbumModel: {} }));
vi.mock("@/models/user", () => ({ UserModel: {} }));
vi.mock("@/models/audit-log", () => ({ AuditLogModel: { create: m.auditCreate } }));
vi.mock("@/models/notification", () => ({ NotificationModel: { updateOne: m.notificationUpdate } }));
vi.mock("@/lib/auth/rate-limit", () => ({ consumeAuthAttempt: vi.fn(async () => true) }));
vi.mock("@/lib/config/r2", () => ({ getR2Environment: vi.fn() }));
vi.mock("@/lib/storage/r2", () => ({ copyPrivateAudioObject: vi.fn(), createPrivateAudioReadUrl: vi.fn(), createPrivateAudioUploadUrl: vi.fn(async () => "https://example.com/upload"), deletePrivateAudioObject: vi.fn(), verifyPrivateArtworkUpload: vi.fn(), verifyPrivateAudioUpload: vi.fn() }));

import { reviewSubmission, startSubmission } from "@/lib/submissions/service";

describe("captured word timestamp persistence through submission and approval", () => {
  const user = new Types.ObjectId();
  const reviewer = new Types.ObjectId();
  const artist = new Types.ObjectId();
  const timed = serializeLyricsWithWordTimes("في حب\nSecond line", [], [[1200, 2130], [4500, 6000]]);
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(mongoose, "startSession").mockResolvedValue({ withTransaction: async (fn: () => Promise<void>) => fn(), endSession: async () => {} } as unknown as mongoose.ClientSession);
    m.artistFind.mockReturnValue({ session: async () => ({ _id: artist, status: "PUBLISHED" }) });
    m.trackCreate.mockImplementation(async (records) => records);
    m.submissionUpdate.mockResolvedValue({ modifiedCount: 1 });
    m.auditCreate.mockResolvedValue([]);
    m.lyricCreate.mockResolvedValue([]);
  });
  afterEach(() => vi.restoreAllMocks());

  it("groups bulk approval emails and in-app notifications", async () => {
    const id = new Types.ObjectId(); const batchId = new Types.ObjectId().toString();
    const submission = { _id: id, uploader: user, reviewer, title: "First", artistName: "Artist", language: "English", status: "IN_REVIEW", rightsDeclaration: true, audioObjectKey: "verified/audio", durationSeconds: 10 };
    const q = { select: vi.fn(), session: vi.fn(), lean: vi.fn(async () => submission) };
    q.select.mockReturnValue(q); q.session.mockReturnValue(q); m.submissionFind.mockReturnValue(q);
    await reviewSubmission({ submissionId: id.toString(), reviewerId: reviewer.toString(), reviewerRole: "MODERATOR", decision: { action: "approve" }, emailBatchId: batchId });
    expect(m.notificationUpdate).toHaveBeenCalledTimes(2);
    expect(m.notificationUpdate.mock.calls[0][1].$setOnInsert.emailState).toBe("NOT_QUEUED");
    expect(m.notificationUpdate.mock.calls[0][1].$setOnInsert.inAppHidden).toBe(true);
    expect(m.notificationUpdate.mock.calls[1][1].$setOnInsert.inAppHidden).not.toBe(true);
    expect(m.notificationUpdate.mock.calls[1][1].$addToSet.emailBatchItems).toEqual({ submissionId: id.toString(), title: "First", artistName: "Artist" });
    expect(m.notificationUpdate.mock.calls[1][1].$setOnInsert.emailBatchId).toBe(batchId);
  });
  it.each([{ name: "single", flags: {} }, { name: "creator bulk", flags: { creatorBulk: true } }, { name: "admin bulk", flags: { adminDirect: true } }])("keeps captured timestamps for $name", async ({ flags }) => {
    const data = submissionUploadSchema.parse({ title: "Test", artistName: "Artist", language: "Arabic", lyrics: timed, translation: "First\nSecond", rightsDeclaration: true, audio: { filename: "song.mp3", contentType: "audio/mpeg", sizeBytes: 10000 } });
    await startSubmission({ userId: user.toString(), request: new Request("https://example.com"), data, ...flags });
    const saved = m.submissionCreate.mock.calls[0][0][0];
    expect(saved.lyrics).toBe("[00:01.20]<00:01.20>في <00:02.13>حب\n[00:04.50]<00:04.50>Second <00:06.00>line");
    const select = vi.fn();
    const q = { select, session: vi.fn(), lean: vi.fn(async () => ({ ...saved, status: "IN_REVIEW", reviewer, audioObjectKey: "verified/audio", durationSeconds: 10 })) };
    select.mockReturnValue(q); q.session.mockReturnValue(q); m.submissionFind.mockReturnValue(q);
    await reviewSubmission({ submissionId: saved._id.toString(), reviewerId: reviewer.toString(), reviewerRole: "ADMIN", decision: { action: "approve" } });
    expect(select.mock.calls[0][0]).toMatch(/\blyrics\b/);
    const published = m.lyricCreate.mock.calls[0][0][0];
    expect(published.lines.map((line: { startMs: number; wordStartMs: number[]; translation: string }) => [line.startMs, line.wordStartMs, line.translation])).toEqual([[1200, [1200, 2130], "First"], [4500, [4500, 6000], "Second"]]);
  });
});
