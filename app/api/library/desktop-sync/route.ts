import { Types } from "mongoose";
import { apiErrorResponse } from "@/lib/api/errors";
import { requirePermission } from "@/lib/auth/require-permission";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { connectToDatabase } from "@/lib/db/connect";
import { desktopSyncWriteSchema } from "@/lib/validation/desktop-sync";
import { UserDesktopSyncModel } from "@/models/user-desktop-sync";

const headers = { "Cache-Control": "private, no-store" };
const MAX_BYTES = 512 * 1024;

async function readBody(request: Request): Promise<unknown> {
  if (!request.body) throw new Error("Missing body");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > MAX_BYTES) { await reader.cancel(); throw new Error("Body too large"); }
    chunks.push(value);
  }
  const buffer = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder().decode(buffer));
}

export async function GET(request: Request) {
  try {
    const user = await requirePermission("library:manage-own", request);
    await connectToDatabase();
    const saved = await UserDesktopSyncModel.findOne({ user: new Types.ObjectId(user.id) }).select("revision data updatedAt").lean();
    return Response.json({ userId: user.id, revision: saved?.revision ?? 0, data: saved?.data ?? null, updatedAt: saved?.updatedAt ?? null }, { headers });
  } catch (error) { return apiErrorResponse(error, "Could not load desktop sync data."); }
}

export async function PUT(request: Request) {
  try {
    const user = await requirePermission("library:manage-own", request);
    const allowed = await consumeAuthAttempt({ purpose: "player-sync", email: user.id, request, limit: 600, windowSeconds: 60 * 60 });
    if (!allowed) return Response.json({ error: "Sync is temporarily rate limited." }, { status: 429, headers });
    const body = desktopSyncWriteSchema.safeParse(await readBody(request).catch(() => null));
    if (!body.success) return Response.json({ error: "Invalid or oversized sync data." }, { status: 400, headers });
    if (body.data.expectedUserId !== user.id) return Response.json({ error: "Your account changed. Please sync again." }, { status: 409, headers });
    await connectToDatabase();
    // First-write conflict safety depends on the unique per-user index.
    await UserDesktopSyncModel.init();
    const { expectedRevision, data } = body.data;
    const filter = { user: new Types.ObjectId(user.id), revision: expectedRevision };
    try {
      const result = await UserDesktopSyncModel.findOneAndUpdate(filter, { $set: { data }, $inc: { revision: 1 } }, { upsert: expectedRevision === 0, returnDocument: "after", setDefaultsOnInsert: false }).lean();
      if (result) return Response.json({ userId: user.id, revision: result.revision, updatedAt: result.updatedAt }, { headers });
    } catch (error) {
      // Competing first writes hit the unique user index; report a conflict.
      if (!(typeof error === "object" && error !== null && "code" in error && error.code === 11000)) throw error;
    }
    return Response.json({ error: "Account data changed on another device. Review and sync again." }, { status: 409, headers });
  } catch (error) { return apiErrorResponse(error, "Could not save desktop sync data."); }
}
