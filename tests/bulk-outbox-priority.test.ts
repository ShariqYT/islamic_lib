import { beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
const m = vi.hoisted(() => ({ updateMany: vi.fn(), claim: vi.fn(), count: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/lib/email/verification", () => ({ sendNotificationEmail: vi.fn() }));
vi.mock("@/models/notification", () => ({ NotificationModel: { updateMany: m.updateMany, findOneAndUpdate: m.claim, countDocuments: m.count } }));
vi.mock("@/models/user", () => ({ UserModel: {} }));
import { processNotificationEmailOutbox } from "@/lib/email/outbox";

describe("batch outbox processing", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    m.updateMany.mockResolvedValue({ modifiedCount: 0 });
    m.claim.mockReturnValue({ select: () => ({ lean: async () => null }) });
    m.count.mockResolvedValue(0);
  });
  it("claims only the finalized owner's approval summaries", async () => {
    const ownerId = new Types.ObjectId().toString();
    const batchId = new Types.ObjectId().toString();
    await processNotificationEmailOutbox(25, { ownerId, batchId, type: "approval" });
    const scope = { emailBatchOwner: new Types.ObjectId(ownerId), emailBatchId: batchId, kind: { $in: ["SUBMISSION_APPROVED"] } };
    expect(m.claim.mock.calls[0][0]).toMatchObject(scope);
    expect(m.updateMany.mock.calls[0][0]).toMatchObject(scope);
    expect(m.count.mock.calls[0][0]).toMatchObject(scope);
  });
  it("keeps regular maintenance unscoped", async () => {
    await processNotificationEmailOutbox();
    expect(m.claim.mock.calls[0][0]).not.toHaveProperty("emailBatchId");
  });
});
