import "server-only";
import type { CreatorSupport } from "@/lib/creator/support";
import mongoose, { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/connect";
import { listPublishedTracksByRightsHolder } from "@/lib/catalog/service";
import { verifiedProfileNeedsReview } from "@/lib/creator/policy";
import { AuditLogModel } from "@/models/audit-log";
import { CreatorProfileModel } from "@/models/creator-profile";
import { ListeningHistoryModel } from "@/models/listening-history";
import { SubmissionModel } from "@/models/submission";
import { TrackModel } from "@/models/track";
import { UserModel } from "@/models/user";
import { ArtistModel } from "@/models/artist";
import { escapeRegex } from "@/lib/validation/catalog";
import type { CreatorProfileInput } from "@/lib/validation/creator";

export class CreatorResourceError extends Error {
  constructor(readonly status: 400 | 403 | 404 | 409 | 429, message: string) {
    super(message);
    this.name = "CreatorResourceError";
  }
}

const id = (value: string) => new Types.ObjectId(value);

export async function getOwnCreatorOverview(userId: string) {
  await connectToDatabase();
  const user = id(userId);
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1_000);
  const [profile, submissionGroups, tracks, [playTotals]] = await Promise.all([
    CreatorProfileModel.findOne({ user }).select("displayName biography websiteUrl socialLinks support status verifiedAt updatedAt").lean(),
    SubmissionModel.aggregate([
      { $match: { uploader: user } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    TrackModel.find({ rightsDeclaredBy: user }).select("title slug language status releaseDate durationSeconds").sort({ releaseDate: -1, _id: -1 }).limit(500).lean(),
    ListeningHistoryModel.aggregate([
      { $match: { $or: [{ secondsPlayed: { $gte: 30 } }, { completed: true }] } },
      { $lookup: { from: TrackModel.collection.name, localField: "track", foreignField: "_id", as: "ownedTrack" } },
      { $unwind: "$ownedTrack" },
      { $match: { "ownedTrack.rightsDeclaredBy": user } },
      { $group: {
        _id: null,
        allTimePlays: { $sum: 1 },
        last30DaysPlays: { $sum: { $cond: [{ $gte: ["$playedAt", since] }, 1, 0] } },
      } },
    ]),
  ]);
  return {
    profile: profile ? {
      id: profile._id.toString(),
      displayName: profile.displayName,
      biography: profile.biography ?? "",
      websiteUrl: profile.websiteUrl ?? "",
      socialLinks: profile.socialLinks ?? [],
      support: (profile.support ?? null) as CreatorSupport | null,
      status: profile.status,
      verifiedAt: profile.verifiedAt ?? null,
      updatedAt: profile.updatedAt ?? new Date(0),
    } : null,
    submissions: Object.fromEntries(submissionGroups.map(({ _id: status, count }) => [status, count])) as Record<string, number>,
    releases: tracks.map((track) => ({
      id: track._id.toString(),
      title: track.title,
      slug: track.slug,
      language: track.language,
      status: track.status,
      releaseDate: track.releaseDate ?? null,
      durationSeconds: track.durationSeconds,
    })),
    analytics: { allTimePlays: playTotals?.allTimePlays ?? 0, last30DaysPlays: playTotals?.last30DaysPlays ?? 0, publishedReleases: tracks.filter(({ status }) => status === "PUBLISHED").length },
  };
}

const DAY_MS = 86_400_000;
const qualifyingListen = { $or: [{ secondsPlayed: { $gte: 30 } }, { completed: true }] };

function startOfUtcDay(timestamp: number) {
  const date = new Date(timestamp);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/** Consecutive UTC day keys ending on `endDay`, oldest first. */
function dayKeys(endDay: number, count: number) {
  return Array.from({ length: count }, (_, index) => new Date(endDay - (count - 1 - index) * DAY_MS).toISOString().slice(0, 10));
}

export type CreatorDailyPoint = { date: string; plays: number; listeners: number; minutes: number };
export type CreatorPeriodTotal = { current: number; previous: number };

/**
 * Aggregate listening insights for recordings attributed to a creator: daily plays, listeners, and minutes for the
 * current period, totals compared with the previous period, and per-recording play counts. Listener identities are
 * never returned.
 */
export async function getOwnCreatorInsights(userId: string, now: number, days = 30) {
  await connectToDatabase();
  const today = startOfUtcDay(now);
  const currentKeys = dayKeys(today, days);
  const previousKeys = dayKeys(today - days * DAY_MS, days);
  const currentStart = new Date(today - (days - 1) * DAY_MS);
  const previousStart = new Date(today - (2 * days - 1) * DAY_MS);
  const owned = await TrackModel.find({ rightsDeclaredBy: id(userId) }).select("_id").lean();
  const trackIds = owned.map((track) => track._id);
  const empty = {
    days,
    activity: currentKeys.map((date): CreatorDailyPoint => ({ date, plays: 0, listeners: 0, minutes: 0 })),
    plays: { current: 0, previous: 0 } as CreatorPeriodTotal,
    listeners: { current: 0, previous: 0 } as CreatorPeriodTotal,
    hours: { current: 0, previous: 0 } as CreatorPeriodTotal,
    allTimePlays: 0,
    byTrack: {} as Record<string, { current: number; allTime: number }>,
  };
  if (!trackIds.length) return empty;

  const [daily, listenerTotals, perTrack] = await Promise.all([
    ListeningHistoryModel.aggregate<{ _id: string; plays: number; listeners: number; seconds: number }>([
      { $match: { track: { $in: trackIds }, playedAt: { $gte: previousStart }, ...qualifyingListen } },
      { $project: { user: 1, secondsPlayed: 1, day: { $dateToString: { format: "%Y-%m-%d", date: "$playedAt" } } } },
      { $group: { _id: { day: "$day", user: "$user" }, plays: { $sum: 1 }, seconds: { $sum: "$secondsPlayed" } } },
      { $group: { _id: "$_id.day", plays: { $sum: "$plays" }, listeners: { $sum: 1 }, seconds: { $sum: "$seconds" } } },
    ]),
    ListeningHistoryModel.aggregate<{ _id: boolean; listeners: number }>([
      { $match: { track: { $in: trackIds }, playedAt: { $gte: previousStart }, ...qualifyingListen } },
      { $project: { user: 1, current: { $gte: ["$playedAt", currentStart] } } },
      { $group: { _id: { user: "$user", current: "$current" } } },
      { $group: { _id: "$_id.current", listeners: { $sum: 1 } } },
    ]),
    ListeningHistoryModel.aggregate<{ _id: Types.ObjectId; allTime: number; current: number }>([
      { $match: { track: { $in: trackIds }, ...qualifyingListen } },
      { $group: { _id: "$track", allTime: { $sum: 1 }, current: { $sum: { $cond: [{ $gte: ["$playedAt", currentStart] }, 1, 0] } } } },
    ]),
  ]);

  const byDay = new Map(daily.map((row) => [row._id, row]));
  const sum = (keys: string[], field: "plays" | "seconds") => keys.reduce((total, key) => total + Number(byDay.get(key)?.[field] ?? 0), 0);
  return {
    days,
    activity: currentKeys.map((date): CreatorDailyPoint => {
      const row = byDay.get(date);
      return { date, plays: Number(row?.plays ?? 0), listeners: Number(row?.listeners ?? 0), minutes: Math.round(Number(row?.seconds ?? 0) / 60) };
    }),
    plays: { current: sum(currentKeys, "plays"), previous: sum(previousKeys, "plays") },
    listeners: {
      current: Number(listenerTotals.find((row) => row._id === true)?.listeners ?? 0),
      previous: Number(listenerTotals.find((row) => row._id === false)?.listeners ?? 0),
    },
    hours: { current: sum(currentKeys, "seconds") / 3_600, previous: sum(previousKeys, "seconds") / 3_600 },
    allTimePlays: perTrack.reduce((total, row) => total + Number(row.allTime ?? 0), 0),
    byTrack: Object.fromEntries(perTrack.map((row) => [String(row._id), { current: Number(row.current ?? 0), allTime: Number(row.allTime ?? 0) }])),
  };
}

export async function saveOwnCreatorProfile(userId: string, input: CreatorProfileInput) {
  await connectToDatabase();
  const user = id(userId);
  const session = await mongoose.startSession();
  const savedProfile = { id: null as string | null };
  try {
    await session.withTransaction(async () => {
      const existing = await CreatorProfileModel.findOne({ user }).select("status displayName biography websiteUrl socialLinks support").session(session).lean();
      if (existing?.status === "SUSPENDED") throw new CreatorResourceError(403, "This creator profile is suspended.");
      const returnToReview = verifiedProfileNeedsReview(existing, input);
      const profile = await CreatorProfileModel.findOneAndUpdate(
        { user },
        {
          $set: {
            displayName: input.displayName,
            ...(input.biography === undefined ? {} : { biography: input.biography }),
            ...(input.websiteUrl === undefined ? {} : { websiteUrl: input.websiteUrl }),
            socialLinks: input.socialLinks,
            support: input.support && (input.support.links.length || input.support.upiId) ? input.support : null,
            ...(returnToReview ? { status: "PENDING", verifiedAt: null } : {}),
          },
          $unset: {
            ...(input.biography === undefined ? { biography: 1 } : {}),
            ...(input.websiteUrl === undefined ? { websiteUrl: 1 } : {}),
          },
          $setOnInsert: { user, ...(returnToReview ? {} : { status: "PENDING", verifiedAt: null }) },
        },
        { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true, session },
      ).select("displayName biography websiteUrl socialLinks support status verifiedAt updatedAt").lean();
      if (!profile) throw new CreatorResourceError(409, "The creator profile could not be saved. Retry the request.");
      savedProfile.id = profile._id.toString();
      await AuditLogModel.create([{
        actor: user,
        action: "CREATOR_PROFILE_UPDATED",
        subjectType: "CreatorProfile",
        subjectId: profile._id,
        summary: returnToReview ? "A creator changed a verified profile; the update was sent for review." : existing ? "A creator updated their profile details." : "A creator created a profile for review.",
      }], { session });
    });
  } finally { await session.endSession(); }
  return savedProfile.id;
}

export type PublicCreatorSort = "name" | "recent" | "releases";

export async function listPublicCreatorProfiles(page = 1, limit = 24, options: { query?: string; sort?: PublicCreatorSort } = {}) {
  await connectToDatabase();
  const safePage = Math.max(1, Math.min(10_000, page));
  const safeLimit = Math.max(1, Math.min(50, limit));
  const query = options.query?.trim().slice(0, 120);
  const sort: Record<string, 1 | -1> = options.sort === "recent"
    ? { verifiedAt: -1, _id: -1 }
    : options.sort === "releases"
      ? { releaseCount: -1, displayName: 1, _id: 1 }
      : { displayName: 1, _id: 1 };
  const [result] = await CreatorProfileModel.aggregate([
    { $match: { status: "VERIFIED", ...(query ? { displayName: new RegExp(escapeRegex(query), "i") } : {}) } },
    { $lookup: { from: UserModel.collection.name, localField: "user", foreignField: "_id", as: "account" } },
    { $unwind: "$account" },
    { $match: { "account.status": "ACTIVE" } },
    { $lookup: {
      from: TrackModel.collection.name,
      let: { owner: "$account._id" },
      pipeline: [
        { $match: { $expr: { $and: [{ $eq: ["$rightsDeclaredBy", "$$owner"] }, { $eq: ["$status", "PUBLISHED"] }] } } },
        { $lookup: { from: ArtistModel.collection.name, localField: "primaryArtist", foreignField: "_id", as: "artist" } },
        { $match: { "artist.status": "PUBLISHED" } },
        { $project: { _id: 0, language: 1 } },
      ],
      as: "publishedTracks",
    } },
    { $addFields: { releaseCount: { $size: "$publishedTracks" }, languages: { $setUnion: ["$publishedTracks.language", []] } } },
    { $sort: sort },
    { $facet: {
      items: [
        { $skip: (safePage - 1) * safeLimit },
        { $limit: safeLimit },
        { $project: {
          _id: 0,
          id: { $toString: "$_id" },
          displayName: 1,
          biography: 1,
          verifiedAt: 1,
          releaseCount: 1,
          languages: 1,
          hasLinks: { $or: [{ $gt: [{ $strLenCP: { $ifNull: ["$websiteUrl", ""] } }, 0] }, { $gt: [{ $size: { $ifNull: ["$socialLinks", []] } }, 0] }] },
        } },
      ],
      total: [{ $count: "value" }],
    } },
  ]);
  const total = Number(result?.total?.[0]?.value ?? 0);
  return {
    items: (result?.items ?? []) as Array<{ id: string; displayName: string; biography?: string; verifiedAt?: Date | null; releaseCount: number; languages: string[]; hasLinks: boolean }>,
    page: safePage,
    limit: safeLimit,
    total,
    pages: Math.ceil(total / safeLimit),
  };
}

export async function getPublicCreatorById(profileId: string) {
  await connectToDatabase();
  if (!Types.ObjectId.isValid(profileId)) return null;
  const [profile] = await CreatorProfileModel.aggregate([
    { $match: { _id: new Types.ObjectId(profileId), status: "VERIFIED" } },
    { $lookup: { from: UserModel.collection.name, localField: "user", foreignField: "_id", as: "account" } },
    { $unwind: "$account" },
    { $match: { "account.status": "ACTIVE" } },
    { $project: {
      _id: 0,
      id: { $toString: "$_id" },
      userId: { $toString: "$account._id" },
      displayName: 1,
      biography: 1,
      websiteUrl: 1,
      socialLinks: 1,
      support: 1,
      verifiedAt: 1,
    } },
    { $limit: 1 },
  ]);
  if (!profile) return null;
  // The profile paginates the list on screen; the full set feeds the totals and "Play all".
  const releases = await listPublishedTracksByRightsHolder(profile.userId, 300);
  return {
    id: profile.id as string,
    displayName: profile.displayName as string,
    biography: (profile.biography ?? "") as string,
    websiteUrl: (profile.websiteUrl ?? "") as string,
    socialLinks: (profile.socialLinks ?? []) as string[],
    support: (profile.support ?? null) as CreatorSupport | null,
    verifiedAt: (profile.verifiedAt ?? null) as Date | null,
    releases,
  };
}

export async function listCreatorProfilesForReview(status: "PENDING" | "VERIFIED" | "SUSPENDED" = "PENDING", page = 1, limit = 25) {
  await connectToDatabase();
  const filter = { status };
  const [items, total] = await Promise.all([
    CreatorProfileModel.find(filter).select("user displayName biography websiteUrl socialLinks support status verifiedAt createdAt updatedAt")
      .populate({ path: "user", select: "name email role status" })
      .sort({ createdAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(),
    CreatorProfileModel.countDocuments(filter),
  ]);
  return {
    items: items.map((profile) => {
      const user = profile.user as unknown as { _id?: unknown; name?: unknown; email?: unknown; role?: unknown; status?: unknown } | null | undefined;
      return ({
      id: profile._id.toString(),
      displayName: profile.displayName,
      biography: profile.biography ?? "",
      websiteUrl: profile.websiteUrl ?? "",
      socialLinks: profile.socialLinks ?? [],
      support: (profile.support ?? null) as CreatorSupport | null,
      status: profile.status,
      createdAt: profile.createdAt ?? new Date(0),
      user: user && typeof user === "object" && "_id" in user
        ? { id: String(user._id), name: String(user.name), email: String(user.email), role: String(user.role), status: String(user.status) }
        : null,
    });}),
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  };
}

export async function reviewCreatorProfile(actorId: string, profileId: string, status: "VERIFIED" | "SUSPENDED") {
  await connectToDatabase();
  const session = await mongoose.startSession();
  let result: { id: string; status: string } | undefined;
  try {
    await session.withTransaction(async () => {
      const existing = await CreatorProfileModel.findById(profileId).select("displayName user").session(session).lean();
      if (!existing) throw new CreatorResourceError(404, "Creator profile not found.");
      const account = await UserModel.findById(existing.user).select("status").session(session).lean();
      if (account?.status !== "ACTIVE") throw new CreatorResourceError(409, "The creator account is not active.");
      const profile = await CreatorProfileModel.findByIdAndUpdate(profileId,
        { $set: { status, verifiedAt: status === "VERIFIED" ? new Date() : null } },
        { returnDocument: "after", runValidators: true, session },
      ).select("displayName status").lean();
      if (!profile) throw new CreatorResourceError(404, "Creator profile not found.");
      await AuditLogModel.create([{
        actor: id(actorId),
        action: "CREATOR_PROFILE_REVIEWED",
        subjectType: "CreatorProfile",
        subjectId: profile._id,
        summary: `Creator profile for ${profile.displayName} was marked ${status.toLocaleLowerCase()}.`,
      }], { session });
      result = { id: profile._id.toString(), status: profile.status };
    });
  } finally { await session.endSession(); }
  if (!result) throw new CreatorResourceError(409, "The creator profile changed during review. Refresh and retry.");
  return result;
}

/** Profile totals per review status for the administration tabs. */
export async function countCreatorProfilesByStatus() {
  await connectToDatabase();
  const rows = await CreatorProfileModel.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]);
  const count = (status: string) => Number(rows.find((row) => row._id === status)?.count ?? 0);
  return { PENDING: count("PENDING"), VERIFIED: count("VERIFIED"), SUSPENDED: count("SUSPENDED") };
}

/** The sadaqah jar of the verified creator who holds the rights to a published track, if they set one up. */
export async function getTrackCreatorSupport(trackId: string) {
  await connectToDatabase();
  if (!Types.ObjectId.isValid(trackId)) return null;
  const track = await TrackModel.findOne({ _id: new Types.ObjectId(trackId), status: "PUBLISHED" }).select("rightsDeclaredBy").lean();
  if (!track?.rightsDeclaredBy) return null;
  const [profile] = await CreatorProfileModel.aggregate([
    { $match: { user: track.rightsDeclaredBy, status: "VERIFIED", support: { $ne: null } } },
    { $lookup: { from: UserModel.collection.name, localField: "user", foreignField: "_id", as: "account" } },
    { $unwind: "$account" },
    { $match: { "account.status": "ACTIVE" } },
    { $project: { _id: 0, id: { $toString: "$_id" }, displayName: 1, support: 1 } },
    { $limit: 1 },
  ]);
  if (!profile?.support || !(profile.support.links?.length || profile.support.upiId)) return null;
  return { creatorId: profile.id as string, displayName: profile.displayName as string, support: profile.support as CreatorSupport };
}
