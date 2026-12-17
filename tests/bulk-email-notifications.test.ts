import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
const mocks = vi.hoisted(() => ({ updateOne: vi.fn(), updateMany: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/models/notification", () => ({ NotificationModel: { updateOne: mocks.updateOne, updateMany: mocks.updateMany } }));
import { queueBulkNotification, releaseBulkNotifications } from "@/lib/email/bulk-notifications";

describe("bulk notification grouping", () => {
  beforeEach(() => vi.resetAllMocks());
  it("groups recordings per batch, category and recipient, with a fallback delay", async () => {
    const owner = new Types.ObjectId(); const recipient = new Types.ObjectId();
    const common = { owner, recipient, batchId: new Types.ObjectId().toString(), kind: "SUBMISSION_REVIEW" as const, title: "Bulk submissions ready for review", body: "Ready", actionPath: "/admin/submissions", session: {} as never };
    const first = new Types.ObjectId(); const second = new Types.ObjectId();
    await queueBulkNotification({ ...common, submissionId: first, submissionTitle: "First", artistName: "Artist" });
    await queueBulkNotification({ ...common, submissionId: second, submissionTitle: "Second", artistName: "Artist" });
    const [filter, update, options] = mocks.updateOne.mock.calls[0];
    expect(filter).toEqual(mocks.updateOne.mock.calls[1][0]);
    expect(filter.user).toEqual(recipient);
    expect(filter.emailState).toBe("QUEUED");
    expect(update.$addToSet.emailBatchItems).toEqual({ submissionId: first.toString(), title: "First", artistName: "Artist" });
    expect(mocks.updateOne.mock.calls[1][1].$addToSet.emailBatchItems.submissionId).toBe(second.toString());
    expect(update.$set.emailNextAttemptAt.getTime()).toBeGreaterThan(Date.now() + 23 * 60 * 60 * 1000);
    expect(options).toMatchObject({ upsert: true, session: common.session });
  });
  it("releases only the owner's queued batch and requested category", async () => {
    const owner = new Types.ObjectId().toString(); const batch = new Types.ObjectId().toString();
    await releaseBulkNotifications(owner, batch, "submission");
    expect(mocks.updateMany.mock.calls[0][0]).toMatchObject({ emailBatchOwner: new Types.ObjectId(owner), emailBatchId: batch, emailState: "QUEUED", kind: { $in: ["SUBMISSION_RECEIVED", "SUBMISSION_REVIEW"] } });
    await releaseBulkNotifications(owner, batch, "approval");
    expect(mocks.updateMany.mock.calls[1][0].kind.$in).toEqual(["SUBMISSION_APPROVED"]);
  });
});
