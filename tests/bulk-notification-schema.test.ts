import mongoose, { Types } from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));

describe("bulk notification schema compatibility", () => {
  afterEach(() => { vi.restoreAllMocks(); });
  it("preserves batch fields when an older Notification model is already cached", async () => {
    if (!mongoose.models.Notification) mongoose.model("Notification", new mongoose.Schema({ user: mongoose.Schema.Types.ObjectId, dedupeKey: String }, { strict: true }));
    const { NotificationModel } = await import("@/models/notification");
    const update = vi.spyOn(NotificationModel.collection, "updateOne").mockResolvedValue({ acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedCount: 1, upsertedId: new Types.ObjectId() } as never);
    const owner = new Types.ObjectId(); const user = new Types.ObjectId();
    await NotificationModel.updateOne({ user, dedupeKey: "bulk:test", emailState: "QUEUED" }, {
      $setOnInsert: { user, dedupeKey: "bulk:test", kind: "SUBMISSION_APPROVED", title: "Test", body: "Test", emailState: "QUEUED", emailBatchOwner: owner, emailBatchId: "batch" },
      $addToSet: { emailBatchItems: { submissionId: "one", title: "Track" } },
    }, { upsert: true });
    const [, sent] = update.mock.calls[0];
    expect(sent).toMatchObject({ $setOnInsert: { emailBatchOwner: owner, emailBatchId: "batch" }, $addToSet: { emailBatchItems: { submissionId: "one", title: "Track" } } });
    expect(NotificationModel.collection.collectionName).toBe("notifications");
  });
});
