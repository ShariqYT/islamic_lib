import "server-only";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/connect";
import { ReminderModel, type ReminderRecord } from "@/models/reminder";
import { reminderLimit, type ReminderInput, type ReminderUpdate } from "@/lib/validation/reminders";
import { nextFireTime } from "@/lib/push/zoned-schedule";

export class ReminderLimitError extends Error {
  constructor() {
    super(`You can keep up to ${reminderLimit} reminders.`);
    this.name = "ReminderLimitError";
  }
}

export type ReminderView = {
  id: string;
  title: string;
  kind: ReminderRecord["kind"];
  time: string;
  days: number[];
  timeZone: string;
  note: string | null;
  enabled: boolean;
  updatedAt: string | null;
};

function toObjectId(id: string) {
  return Types.ObjectId.isValid(id) ? new Types.ObjectId(id) : null;
}

function toView(record: ReminderRecord & { _id: Types.ObjectId }): ReminderView {
  return {
    id: record._id.toString(),
    title: record.title,
    kind: record.kind,
    time: record.time,
    days: [...(record.days ?? [])].sort((left, right) => left - right),
    timeZone: record.timeZone,
    note: record.note ?? null,
    enabled: record.enabled !== false,
    updatedAt: record.updatedAt ? new Date(record.updatedAt).toISOString() : null,
  };
}

export async function listReminders(userId: string): Promise<ReminderView[]> {
  const user = toObjectId(userId);
  if (!user) return [];
  await connectToDatabase();
  const records = await ReminderModel.find({ user }).sort({ time: 1, _id: 1 }).limit(reminderLimit).lean();
  return records.map((record) => toView(record as ReminderRecord & { _id: Types.ObjectId }));
}

export async function createReminder(userId: string, input: ReminderInput): Promise<ReminderView> {
  const user = toObjectId(userId);
  if (!user) throw new ReminderLimitError();
  await connectToDatabase();
  if (await ReminderModel.countDocuments({ user }) >= reminderLimit) throw new ReminderLimitError();
  const record = await ReminderModel.create({ ...input, user, nextFireAt: input.enabled === false ? null : nextFireTime(input, new Date()) });
  return toView(record.toObject() as ReminderRecord & { _id: Types.ObjectId });
}

/** Updates a reminder the user owns; returns null when it doesn't exist or belongs to someone else. */
export async function updateReminder(userId: string, reminderId: string, update: ReminderUpdate): Promise<ReminderView | null> {
  const user = toObjectId(userId);
  const id = toObjectId(reminderId);
  if (!user || !id) return null;
  await connectToDatabase();
  const { note, ...rest } = update;
  const changes: Record<string, unknown> = { $set: rest };
  if (note !== undefined) {
    if (note) (changes.$set as Record<string, unknown>).note = note;
    else changes.$unset = { note: "" };
  }
  const record = await ReminderModel.findOneAndUpdate({ _id: id, user }, changes, { returnDocument: "after", runValidators: true }).lean();
  if (!record) return null;
  // Any change to the time, days, zone or switch reschedules background delivery.
  const nextFireAt = record.enabled === false ? null : nextFireTime(record, new Date());
  await ReminderModel.updateOne({ _id: id, user }, { $set: { nextFireAt } });
  return toView(record as ReminderRecord & { _id: Types.ObjectId });
}

export async function deleteReminder(userId: string, reminderId: string): Promise<boolean> {
  const user = toObjectId(userId);
  const id = toObjectId(reminderId);
  if (!user || !id) return false;
  await connectToDatabase();
  const result = await ReminderModel.deleteOne({ _id: id, user });
  return result.deletedCount > 0;
}
