import { getPushConfig } from "@/lib/push/service";

/** The public VAPID key browsers need to subscribe; null when background reminders are not set up. */
export async function GET() {
  return Response.json({ publicKey: getPushConfig()?.publicKey ?? null }, { headers: { "Cache-Control": "public, max-age=300" } });
}
