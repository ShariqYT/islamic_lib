import "server-only";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/connect";
import { NotificationModel } from "@/models/notification";

function userObjectId(userId: string) {
  return new Types.ObjectId(userId);
}

export async function listNotifications(userId: string, page = 1, limit = 25, options: { unreadOnly?: boolean } = {}) {
  await connectToDatabase();
  const user = userObjectId(userId);
  const visible = { user, inAppHidden: { $ne: true } };
  const filter = options.unreadOnly ? { ...visible, readAt: null } : visible;
  const [items, all, unread] = await Promise.all([
    NotificationModel.find(filter)
      .select("kind title body actionPath readAt createdAt")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    NotificationModel.countDocuments(visible),
    NotificationModel.countDocuments({ ...visible, readAt: null }),
  ]);
  // `total` and `pages` describe the current view; `all` and `unread` feed the tab counts.
  const total = options.unreadOnly ? unread : all;
  return {
    items: items.map((item) => ({
      _id: item._id.toString(),
      kind: item.kind,
      title: item.title,
      body: item.body,
      actionPath: item.actionPath?.startsWith("/") && !item.actionPath.startsWith("//") && !item.actionPath.includes("\\")
        ? item.actionPath
        : undefined,
      readAt: item.readAt ?? null,
      createdAt: item.createdAt,
    })),
    page,
    limit,
    total,
    all,
    unread,
    pages: Math.ceil(total / limit),
  };
}

export async function markNotificationRead(userId: string, notificationId?: string) {
  await connectToDatabase();
  const filter = { user: userObjectId(userId), inAppHidden: { $ne: true }, readAt: null, ...(notificationId ? { _id: userObjectId(notificationId) } : {}) };
  if (notificationId) {
    const result = await NotificationModel.updateOne(filter, { $set: { readAt: new Date() } });
    return { updated: result.modifiedCount };
  }
  const result = await NotificationModel.updateMany(filter, { $set: { readAt: new Date() } });
  return { updated: result.modifiedCount };
}
