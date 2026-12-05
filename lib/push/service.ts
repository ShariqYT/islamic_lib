import "server-only";
import * as webpush from "web-push";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/connect";
import { PushSubscriptionModel } from "@/models/push-subscription";

/** VAPID keys from the environment (generate them with `pnpm push:keys`). Null when push is not set up. */
export function getPushConfig() {
  const publicKey = process.env.WEB_PUSH_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.WEB_PUSH_VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return null;
  const contact = process.env.WEB_PUSH_CONTACT?.trim() || `mailto:${process.env.SMTP_FROM?.match(/<([^>]+)>/)?.[1] ?? process.env.SMTP_USER ?? "support@islamiclib.app"}`;
  return { publicKey, privateKey, contact: contact.startsWith("mailto:") || contact.startsWith("https://") ? contact : `mailto:${contact}` };
}

export type PushPayload = { title: string; body: string; url: string; tag: string };

export async function savePushSubscription(input: { userId: string; endpoint: string; keys: { p256dh: string; auth: string }; timeZone: string; userAgent?: string }) {
  await connectToDatabase();
  await PushSubscriptionModel.updateOne(
    { endpoint: input.endpoint },
    { $set: { user: new Types.ObjectId(input.userId), keys: input.keys, timeZone: input.timeZone, userAgent: input.userAgent?.slice(0, 300), failureCount: 0 } },
    { upsert: true, runValidators: true },
  );
}

export async function deletePushSubscription(userId: string, endpoint: string) {
  await connectToDatabase();
  const result = await PushSubscriptionModel.deleteOne({ endpoint, user: new Types.ObjectId(userId) });
  return result.deletedCount > 0;
}

export async function countPushSubscriptions(userId: string) {
  await connectToDatabase();
  return PushSubscriptionModel.countDocuments({ user: new Types.ObjectId(userId) });
}

/**
 * Sends `payload` to every device the listener enabled. Endpoints the push service reports as gone
 * (404/410) are removed; repeated failures drop a subscription after five tries.
 */
export async function sendPushToUser(userId: string | Types.ObjectId, payload: PushPayload) {
  const config = getPushConfig();
  if (!config) return { sent: 0, failed: 0, removed: 0, configured: false };
  await connectToDatabase();
  const subscriptions = await PushSubscriptionModel.find({ user: typeof userId === "string" ? new Types.ObjectId(userId) : userId }).lean();
  let sent = 0;
  let failed = 0;
  let removed = 0;
  await Promise.all(subscriptions.map(async (subscription) => {
    try {
      await webpush.sendNotification(
        { endpoint: subscription.endpoint, keys: subscription.keys },
        JSON.stringify(payload),
        { TTL: 60 * 30, urgency: "high", topic: payload.tag.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32) || undefined, vapidDetails: { subject: config.contact, publicKey: config.publicKey, privateKey: config.privateKey } },
      );
      sent += 1;
      await PushSubscriptionModel.updateOne({ _id: subscription._id }, { $set: { lastSuccessAt: new Date(), failureCount: 0 } });
    } catch (error) {
      const status = typeof error === "object" && error && "statusCode" in error ? Number((error as { statusCode?: number }).statusCode) : 0;
      if (status === 404 || status === 410 || (subscription.failureCount ?? 0) >= 4) {
        await PushSubscriptionModel.deleteOne({ _id: subscription._id });
        removed += 1;
      } else {
        await PushSubscriptionModel.updateOne({ _id: subscription._id }, { $inc: { failureCount: 1 } });
        failed += 1;
      }
    }
  }));
  return { sent, failed, removed, configured: true };
}
