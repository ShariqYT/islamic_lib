import { z } from "zod";

const timeZoneSchema = z.string().trim().min(1).max(64).refine((value) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, "Choose a valid time zone.");

export const pushSubscriptionSchema = z.object({
  endpoint: z.url().max(2_048).refine((value) => value.startsWith("https://"), "Push endpoints must use HTTPS."),
  keys: z.object({ p256dh: z.string().min(16).max(256), auth: z.string().min(8).max(128) }),
  timeZone: timeZoneSchema.default("UTC"),
});

export const pushUnsubscribeSchema = z.object({ endpoint: z.url().max(2_048) });
