import "server-only";
import { connectToDatabase } from "@/lib/db/connect";
import { ReminderModel } from "@/models/reminder";
import { reminderKindMeta } from "@/lib/reminders/kinds";
import { nextFireTime } from "@/lib/push/zoned-schedule";
import { getPushConfig, sendPushToUser } from "@/lib/push/service";

/** Reminders due within this window are still delivered (schedulers can run a few minutes late). */
export const reminderGraceMs = 30 * 60_000;

/**
 * Sends background notifications for reminders that came due since the last run, then schedules each
 * one's next occurrence. Safe to call every minute; each occurrence is claimed atomically, so it is sent once.
 */
export async function dispatchDueReminders(now = new Date(), batchSize = 200) {
  if (!getPushConfig()) return { configured: false, scheduled: 0, delivered: 0, skippedLate: 0, notifications: 0 };
  await connectToDatabase();

  // Reminders saved before background delivery existed (or re-enabled) get their first fire time.
  const unscheduled = await ReminderModel.find({ enabled: true, nextFireAt: null }).select("time days timeZone").limit(batchSize).lean();
  for (const reminder of unscheduled) {
    await ReminderModel.updateOne({ _id: reminder._id, nextFireAt: null }, { $set: { nextFireAt: nextFireTime(reminder, now) } });
  }

  const due = await ReminderModel.find({ enabled: true, nextFireAt: { $ne: null, $lte: now } })
    .select("user title kind note time days timeZone nextFireAt")
    .sort({ nextFireAt: 1 })
    .limit(batchSize)
    .lean();
  let delivered = 0;
  let skippedLate = 0;
  let notifications = 0;
  for (const reminder of due) {
    const firedAt = reminder.nextFireAt as Date;
    const following = nextFireTime(reminder, new Date(Math.max(now.getTime(), firedAt.getTime())));
    // Claim this occurrence before sending so overlapping runs never notify twice.
    const claim = await ReminderModel.updateOne({ _id: reminder._id, nextFireAt: firedAt }, { $set: { nextFireAt: following } });
    if (!claim.modifiedCount) continue;
    if (now.getTime() - firedAt.getTime() > reminderGraceMs) {
      skippedLate += 1;
      continue;
    }
    const meta = reminderKindMeta[reminder.kind] ?? reminderKindMeta.CUSTOM;
    const result = await sendPushToUser(reminder.user, {
      title: reminder.title,
      body: reminder.note || `${meta.label} reminder`,
      url: meta.href,
      // Same tag as the in-page scheduler, so a device with the site open does not show it twice.
      tag: `${reminder._id.toString()}:${firedAt.toISOString()}`,
    });
    delivered += 1;
    notifications += result.sent;
  }
  return { configured: true, scheduled: unscheduled.length, delivered, skippedLate, notifications };
}
