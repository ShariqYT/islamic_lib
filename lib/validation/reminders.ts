import { z } from "zod";
import { reminderKinds } from "@/lib/reminders/kinds";

export const reminderLimit = 20;

const titleSchema = z.string().trim().min(1, "Give the reminder a name.").max(80, "Keep the name under 80 characters.");
const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a time such as 06:30.");
const daysSchema = z.array(z.number().int().min(0).max(6)).max(7)
  .transform((days) => [...new Set(days)].sort((left, right) => left - right))
  // Every day of the week is stored the same way as "every day".
  .transform((days) => days.length === 7 ? [] : days);
const timeZoneSchema = z.string().trim().min(1).max(64).refine((value) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, "Choose a valid time zone.");
const noteSchema = z.string().trim().max(240, "Keep the note under 240 characters.");

export const reminderInputSchema = z.object({
  title: titleSchema,
  kind: z.enum(reminderKinds).default("CUSTOM"),
  time: timeSchema,
  days: daysSchema.default([]),
  timeZone: timeZoneSchema.default("UTC"),
  note: noteSchema.optional().transform((value) => value || undefined),
  enabled: z.boolean().default(true),
});

/** Partial updates; an empty note clears it. */
export const reminderUpdateSchema = z.object({
  title: titleSchema,
  kind: z.enum(reminderKinds),
  time: timeSchema,
  days: daysSchema,
  timeZone: timeZoneSchema,
  note: noteSchema,
  enabled: z.boolean(),
}).partial().refine((value) => Object.keys(value).length > 0, "Nothing to update.");

export type ReminderInput = z.infer<typeof reminderInputSchema>;
export type ReminderUpdate = z.infer<typeof reminderUpdateSchema>;
