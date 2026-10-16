import { model, models, Schema, type Model, type Types } from "mongoose";
import { reminderKinds, type ReminderKind } from "@/lib/reminders/kinds";

export { reminderKinds, type ReminderKind };

export interface ReminderRecord {
  user: Types.ObjectId;
  title: string;
  kind: ReminderKind;
  /** Local wall-clock time, "HH:MM" in 24-hour format. */
  time: string;
  /** Days of the week, 0 = Sunday. Empty means every day. */
  days: number[];
  /** IANA time zone the reminder was created in, kept for calendar exports. */
  timeZone: string;
  note?: string;
  enabled: boolean;
  /** Next UTC instant to send a background notification (null while switched off). */
  nextFireAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const reminderSchema = new Schema<ReminderRecord>(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    kind: { type: String, enum: reminderKinds, required: true, default: "CUSTOM" },
    time: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    days: { type: [Number], default: [] },
    timeZone: { type: String, required: true, maxlength: 64, default: "UTC" },
    note: { type: String, trim: true, maxlength: 240 },
    enabled: { type: Boolean, default: true },
    nextFireAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

reminderSchema.index({ user: 1, time: 1 });
reminderSchema.index({ enabled: 1, nextFireAt: 1 });

export const ReminderModel: Model<ReminderRecord> = models.Reminder as Model<ReminderRecord> ??
  model<ReminderRecord>("Reminder", reminderSchema);
