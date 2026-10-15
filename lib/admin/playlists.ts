import "server-only";
import mongoose, { Types } from "mongoose";
import { AuditLogModel } from "@/models/audit-log";
import { PlaylistModel } from "@/models/playlist";
import { connectToDatabase } from "@/lib/db/connect";
import { escapeRegex } from "@/lib/validation/catalog";

export async function listAdminPlaylists(input: { page: number; limit: number; visibility: "ALL" | "PUBLIC" | "UNLISTED" | "PRIVATE"; query?: string }) {
  await connectToDatabase();
  const filter: Record<string, unknown> = {
    ...(input.visibility !== "ALL" ? { visibility: input.visibility } : {}),
    ...(input.query ? { $or: [
      { title: new RegExp(escapeRegex(input.query), "i") },
      { description: new RegExp(escapeRegex(input.query), "i") },
    ] } : {}),
  };
  const [items, total] = await Promise.all([
    PlaylistModel.find(filter).select("owner title description visibility tracks createdAt updatedAt +moderationStatus")
      .populate({ path: "owner", select: "name email status" }).sort({ updatedAt: -1, _id: -1 })
      .skip((input.page - 1) * input.limit).limit(input.limit).lean(),
    PlaylistModel.countDocuments(filter),
  ]);
  return {
    items: items.map((playlist) => {
      const owner = playlist.owner as unknown as { _id?: unknown; name?: unknown; email?: unknown; status?: unknown } | null | undefined;
      return ({
      id: playlist._id.toString(),
      title: playlist.title,
      description: playlist.description ?? "",
      visibility: playlist.visibility,
      moderationStatus: playlist.moderationStatus ?? "ACTIVE",
      trackCount: playlist.tracks.length,
      updatedAt: playlist.updatedAt,
      owner: owner && typeof owner === "object" && "_id" in owner
        ? { name: String(owner.name), email: String(owner.email), status: String(owner.status) }
        : null,
    });}), page: input.page, limit: input.limit, total, pages: Math.ceil(total / input.limit),
  };
}

export async function setAdminPlaylistModeration(actorId: string, playlistId: string, status: "ACTIVE" | "HIDDEN") {
  await connectToDatabase();
  const session = await mongoose.startSession();
  let changed = false;
  try {
    await session.withTransaction(async () => {
      const current = await PlaylistModel.findById(playlistId).select("title owner visibility +moderationStatus").session(session).lean();
      if (!current) return;
      const modified = await PlaylistModel.updateOne(
        {
          _id: current._id,
          ...(current.moderationStatus ? { moderationStatus: current.moderationStatus } : { $or: [{ moderationStatus: "ACTIVE" }, { moderationStatus: { $exists: false } }] }),
        },
        { $set: { moderationStatus: status }, $inc: { revision: 1 } },
        { session },
      );
      if (!modified.matchedCount) return;
      if (modified.modifiedCount) {
        await AuditLogModel.create([{
          actor: new Types.ObjectId(actorId),
          action: "PLAYLIST_MODERATED",
          subjectType: "Playlist",
          subjectId: current._id,
          summary: `Playlist ${current.title} was marked ${status.toLowerCase()}.`,
        }], { session });
        changed = true;
      }
    });
  } finally { await session.endSession(); }
  if (!changed) return { changed: false };
  return { changed: true, status };
}
