import { timingSafeEqual } from "node:crypto";

export type CronAuthorization = "authorized" | "unauthorized" | "misconfigured";

export function authorizeCronRequest(request: Request, secret = process.env.CRON_SECRET): CronAuthorization {
  const configuredSecret = secret?.trim() ?? "";
  if (configuredSecret.length < 16) return "misconfigured";
  const expected = Buffer.from(`Bearer ${configuredSecret}`);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  return expected.length === received.length && timingSafeEqual(expected, received)
    ? "authorized"
    : "unauthorized";
}
