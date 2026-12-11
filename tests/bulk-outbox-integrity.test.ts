import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
const m = vi.hoisted(() => ({ updateMany: vi.fn(), updateOne: vi.fn(), claim: vi.fn(), count: vi.fn(), send: vi.fn(), user: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/lib/email/verification", () => ({ sendNotificationEmail: m.send }));
vi.mock("@/models/notification", () => ({ NotificationModel: { updateMany: m.updateMany, updateOne: m.updateOne, findOneAndUpdate: m.claim, countDocuments: m.count } }));
vi.mock("@/models/user", () => ({ UserModel: { findOne: m.user } }));
import { processNotificationEmailOutbox } from "@/lib/email/outbox";
describe("incomplete bulk emails", () => {
  beforeEach(() => { vi.resetAllMocks(); m.updateMany.mockResolvedValue({ modifiedCount: 0 }); m.count.mockResolvedValue(0); });
  it("does not send a batch summary whose item list is missing", async () => {
    const id = new Types.ObjectId();
    m.claim.mockReturnValue({ select: () => ({ lean: async () => ({ _id: id, dedupeKey: "bulk:owner:batch:SUBMISSION_APPROVED", emailAttemptCount: 1 }) }) });
    const result = await processNotificationEmailOutbox(1);
    expect(result.failed).toBe(1);
    expect(m.updateOne).toHaveBeenCalledWith({ _id: id, emailState: "SENDING" }, { $set: { emailState: "FAILED", emailClaimedAt: null, emailLastError: "BATCH_ITEMS_MISSING" } });
    expect(m.send).not.toHaveBeenCalled();
    expect(m.user).not.toHaveBeenCalled();
  });
});
