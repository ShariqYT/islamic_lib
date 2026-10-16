import { createHmac, timingSafeEqual } from "node:crypto";

/** Signed, non-expiring unsubscribe links: anyone holding the link can only switch the digest off. */
function secret() {
  const value = process.env.AUTH_SECRET?.trim();
  if (!value) throw new Error("AUTH_SECRET is required to sign unsubscribe links.");
  return value;
}

export function digestUnsubscribeToken(userId: string, key = secret()) {
  return createHmac("sha256", key).update(`weekly-digest-unsubscribe:${userId}`).digest("base64url");
}

export function verifyDigestUnsubscribeToken(userId: string, token: string, key = secret()) {
  const expected = Buffer.from(digestUnsubscribeToken(userId, key));
  const received = Buffer.from(token);
  return expected.length === received.length && timingSafeEqual(expected, received);
}

export function digestUnsubscribePath(userId: string, key?: string) {
  return `/api/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${encodeURIComponent(digestUnsubscribeToken(userId, key))}`;
}

/** ISO-8601 week key, e.g. "2026-W42" (weeks start on Monday, in UTC). */
export function isoWeekKey(date: Date) {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const weekday = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(day.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((day.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}
