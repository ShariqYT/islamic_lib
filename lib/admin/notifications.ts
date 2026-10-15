import "server-only";
import { connectToDatabase } from "@/lib/db/connect";
import { CopyrightEmailOutboxModel } from "@/models/copyright-email-outbox";
import { NotificationModel } from "@/models/notification";

const notificationStates = ["NOT_QUEUED", "QUEUED", "SENDING", "SENT", "FAILED"] as const;
const copyrightStates = ["QUEUED", "SENDING", "SENT", "FAILED"] as const;

async function countStates(collection: typeof NotificationModel | typeof CopyrightEmailOutboxModel, states: readonly string[]) {
  const groups = await collection.aggregate([{ $group: { _id: "$emailState", count: { $sum: 1 } } }]);
  return Object.fromEntries(states.map((state) => [state, Number(groups.find((group) => group._id === state)?.count ?? 0)]));
}

export async function getAdminNotificationOverview() {
  await connectToDatabase();
  const [notifications, copyrightEmails] = await Promise.all([
    countStates(NotificationModel, notificationStates),
    countStates(CopyrightEmailOutboxModel, copyrightStates),
  ]);
  return { notifications, copyrightEmails };
}
