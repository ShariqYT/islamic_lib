import "server-only";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/connect";
import { FollowModel } from "@/models/follow";
import { TrackModel } from "@/models/track";
import { ArtistModel } from "@/models/artist";
import { AlbumModel } from "@/models/album";
import { UserModel } from "@/models/user";
import { sendWeeklyDigestEmail } from "@/lib/email/verification";
import { digestUnsubscribePath, isoWeekKey } from "@/lib/email/digest-token";

export type DigestItem = { title: string; artist: string; language: string; path: string };

/** Publicly visible recordings released in the last week by the artists `userId` follows (newest first). */
export async function buildWeeklyDigest(userId: Types.ObjectId, since: Date, limit = 12): Promise<DigestItem[]> {
  const follows = await FollowModel.find({ user: userId }).select("artist").lean();
  if (!follows.length) return [];
  const artistIds = follows.map((follow) => follow.artist);
  const rows = await TrackModel.aggregate([
    { $match: { status: "PUBLISHED", primaryArtist: { $in: artistIds }, releaseDate: { $gte: since } } },
    { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
    { $unwind: "$artist" },
    { $match: { "artist.status": "PUBLISHED" } },
    { $set: { albumId: "$album" } },
    { $lookup: { from: AlbumModel.collection.name, localField: "albumId", foreignField: "_id", as: "album" } },
    { $unwind: { path: "$album", preserveNullAndEmptyArrays: true } },
    { $match: { $or: [{ albumId: null }, { $and: [{ "album.status": "PUBLISHED" }, { $expr: { $eq: ["$album.primaryArtist", "$primaryArtist"] } }] }] } },
    { $sort: { releaseDate: -1, _id: -1 } },
    { $limit: limit },
    { $project: { _id: 0, title: 1, slug: 1, language: 1, artistName: "$artist.name" } },
  ]);
  return rows.map((row) => ({ title: row.title, artist: row.artistName, language: row.language, path: `/tracks/${encodeURIComponent(row.slug)}` }));
}

function smtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.SMTP_FROM);
}

/**
 * Sends this week's digest to listeners who opted in when maintenance is explicitly invoked. Each listener is
 * handled once per ISO week (the week is claimed before sending), and weeks without new releases send nothing.
 */
export async function processWeeklyDigests(input: { now?: Date; limit?: number } = {}) {
  const now = input.now ?? new Date();
  const limit = Math.max(1, Math.min(200, input.limit ?? 50));
  if (!smtpConfigured()) return { configured: false, considered: 0, sent: 0, empty: 0, failed: 0 };
  await connectToDatabase();
  const week = isoWeekKey(now);
  const since = new Date(now.getTime() - 7 * 86_400_000);
  let considered = 0;
  let sent = 0;
  let empty = 0;
  let failed = 0;
  for (let index = 0; index < limit; index += 1) {
    const user = await UserModel.findOneAndUpdate(
      { "emailPreferences.weeklyDigest": true, status: "ACTIVE", emailVerifiedAt: { $type: "date" }, digestWeek: { $ne: week } },
      { $set: { digestWeek: week } },
      { returnDocument: "after" },
    ).select("email name").lean();
    if (!user) break;
    considered += 1;
    const items = await buildWeeklyDigest(user._id, since);
    if (!items.length) { empty += 1; continue; }
    try {
      await sendWeeklyDigestEmail({ email: user.email, name: user.name, items, unsubscribePath: digestUnsubscribePath(user._id.toString()), weekKey: week });
      sent += 1;
    } catch {
      // Release the claim so tomorrow's run tries again this week.
      await UserModel.updateOne({ _id: user._id, digestWeek: week }, { $set: { digestWeek: null } });
      failed += 1;
    }
  }
  return { configured: true, considered, sent, empty, failed };
}

export async function setWeeklyDigest(userId: string, enabled: boolean) {
  await connectToDatabase();
  await UserModel.updateOne({ _id: new Types.ObjectId(userId) }, { $set: { "emailPreferences.weeklyDigest": enabled } });
}

export async function getEmailPreferences(userId: string) {
  await connectToDatabase();
  const user = await UserModel.findById(new Types.ObjectId(userId)).select("emailPreferences").lean();
  return { weeklyDigest: user?.emailPreferences?.weeklyDigest === true };
}
