import { describe, expect, it, vi, beforeEach } from "vitest";
import { Types } from "mongoose";
const m = vi.hoisted(() => ({ find: vi.fn(), count: vi.fn(), updateMany: vi.fn(), updateOne: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/connect", () => ({ connectToDatabase: vi.fn() }));
vi.mock("@/models/notification", () => ({ NotificationModel: { find: m.find, countDocuments: m.count, updateMany: m.updateMany, updateOne: m.updateOne } }));
import { listNotifications, markNotificationRead } from "@/lib/notifications/service";

describe("notification visibility", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const q = { select: vi.fn(), sort: vi.fn(), skip: vi.fn(), limit: vi.fn(), lean: vi.fn(async () => []) };
    q.select.mockReturnValue(q); q.sort.mockReturnValue(q); q.skip.mockReturnValue(q); q.limit.mockReturnValue(q);
    m.find.mockReturnValue(q); m.count.mockResolvedValue(0); m.updateMany.mockResolvedValue({ modifiedCount: 0 });
  });
  it.each([false, true])("excludes hidden items from list and counts, unreadOnly=%s", async unreadOnly => {
    const id = new Types.ObjectId();
    await listNotifications(id.toString(), 1, 25, { unreadOnly });
    expect(m.find.mock.calls[0][0]).toMatchObject({ user: id, inAppHidden: { $ne: true }, ...(unreadOnly ? { readAt: null } : {}) });
    expect(m.count.mock.calls).toHaveLength(2);
    for (const [filter] of m.count.mock.calls) expect(filter).toMatchObject({ user: id, inAppHidden: { $ne: true } });
  });
  it("marks only visible notifications read", async () => {
    const id = new Types.ObjectId(); await markNotificationRead(id.toString());
    expect(m.updateMany.mock.calls[0][0]).toMatchObject({ user: id, inAppHidden: { $ne: true }, readAt: null });
  });
});
