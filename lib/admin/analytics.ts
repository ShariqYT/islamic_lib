import "server-only";
import { FeedbackModel } from "@/models/feedback";
import type { AdminDashboardScope } from "@/lib/admin/dashboard-scope";
import { connectToDatabase } from "@/lib/db/connect";
import { listAuditLogs } from "@/lib/admin/audit";
import { AlbumModel } from "@/models/album";
import { ArtistModel } from "@/models/artist";
import { CopyrightEmailOutboxModel } from "@/models/copyright-email-outbox";
import { CopyrightReportModel } from "@/models/copyright-report";
import { CreatorProfileModel } from "@/models/creator-profile";
import { ListeningHistoryModel } from "@/models/listening-history";
import { NotificationModel } from "@/models/notification";
import { PlaylistModel } from "@/models/playlist";
import { SubmissionModel } from "@/models/submission";
import { TrackModel } from "@/models/track";
import { UserModel } from "@/models/user";

const DAY_MS = 24 * 60 * 60 * 1_000;
const qualifyingListen = { $or: [{ secondsPlayed: { $gte: 30 } }, { completed: true }] };

export { adminDashboardScope, type AdminDashboardScope } from "@/lib/admin/dashboard-scope";

export type DailyPoint = { date: string; plays: number; listeners: number; minutes: number };
export type WeeklyPoint = { week: string; accounts: number; submissions: number; decisions: number };
export type Slice = { key: string; label: string; value: number };
export type Kpi = {
  id: string;
  label: string;
  value: number;
  previous: number | null;
  format: "number" | "hours";
  hint: string;
  series: number[];
  href?: string;
};
export type AttentionItem = {
  id: string;
  kind: "submission" | "report" | "creator" | "delivery";
  title: string;
  detail: string;
  createdAt: string | null;
  href: string;
};

function dayKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function startOfUtcDay(timestamp: number) {
  const date = new Date(timestamp);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/** Consecutive UTC day keys ending today, oldest first. */
function dayKeys(endDay: number, count: number) {
  return Array.from({ length: count }, (_, index) => dayKey(new Date(endDay - (count - 1 - index) * DAY_MS)));
}

async function countByDay(model: typeof UserModel | typeof SubmissionModel, field: "createdAt" | "reviewedAt", match: Record<string, unknown>) {
  const rows = await (model as typeof UserModel).aggregate<{ _id: string; count: number }>([
    { $match: match },
    { $project: { day: { $dateToString: { format: "%Y-%m-%d", date: `$${field}` } } } },
    { $group: { _id: "$day", count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [row._id, Number(row.count) || 0]));
}

function sumRange(map: Map<string, number>, keys: string[]) {
  return keys.reduce((total, key) => total + (map.get(key) ?? 0), 0);
}

function slices<T extends string>(rows: Array<{ _id: T | null; count: number }>, labels: Record<T, string>): Slice[] {
  return (Object.keys(labels) as T[]).map((key) => ({ key, label: labels[key], value: Number(rows.find((row) => row._id === key)?.count ?? 0) }));
}

const trackStatusLabels = { PUBLISHED: "Published", DRAFT: "Draft", HIDDEN: "Hidden", TAKEN_DOWN: "Taken down" } as const;
const roleLabels = { USER: "Listeners", CREATOR: "Creators", MODERATOR: "Moderators", ADMIN: "Administrators", SUPER_ADMIN: "Super administrators" } as const;
const decisionLabels = { APPROVED: "Approved", CHANGES_REQUESTED: "Changes requested", REJECTED: "Rejected" } as const;

/**
 * Aggregated, privacy-preserving operational analytics for the administration dashboard.
 * Only sections allowed by `scope` are queried; listening data is reported in aggregate only.
 */
export async function getAdminDashboard(scope: AdminDashboardScope, now: number, days = 30) {
  await connectToDatabase();
  const today = startOfUtcDay(now);
  const currentKeys = dayKeys(today, days);
  const previousKeys = dayKeys(today - days * DAY_MS, days);
  const currentStart = new Date(today - (days - 1) * DAY_MS);
  const previousStart = new Date(today - (2 * days - 1) * DAY_MS);
  const weeks = 12;
  const weeksStart = new Date(today - (weeks * 7 - 1) * DAY_MS);

  const [
    listening,
    listenerTotals,
    topTracks,
    trackStatuses,
    languages,
    catalogTotals,
    accountsByDay,
    roles,
    submissionsByDay,
    decisionsByDay,
    queue,
    decisionMix,
    audit,
  ] = await Promise.all([
    scope.listening ? ListeningHistoryModel.aggregate<{ _id: string; plays: number; listeners: number; seconds: number }>([
      { $match: { playedAt: { $gte: previousStart }, ...qualifyingListen } },
      { $project: { user: 1, secondsPlayed: 1, day: { $dateToString: { format: "%Y-%m-%d", date: "$playedAt" } } } },
      { $group: { _id: { day: "$day", user: "$user" }, plays: { $sum: 1 }, seconds: { $sum: "$secondsPlayed" } } },
      { $group: { _id: "$_id.day", plays: { $sum: "$plays" }, listeners: { $sum: 1 }, seconds: { $sum: "$seconds" } } },
    ]) : null,
    scope.listening ? ListeningHistoryModel.aggregate<{ _id: boolean; listeners: number }>([
      { $match: { playedAt: { $gte: previousStart }, ...qualifyingListen } },
      { $project: { user: 1, current: { $gte: ["$playedAt", currentStart] } } },
      { $group: { _id: { user: "$user", current: "$current" } } },
      { $group: { _id: "$_id.current", listeners: { $sum: 1 } } },
    ]) : null,
    scope.listening ? ListeningHistoryModel.aggregate<{ _id: unknown; plays: number; completed: number; listeners: unknown[]; track?: { title?: string; slug?: string; status?: string }; artist?: { name?: string } }>([
      { $match: { playedAt: { $gte: currentStart }, ...qualifyingListen } },
      { $group: { _id: "$track", plays: { $sum: 1 }, completed: { $sum: { $cond: ["$completed", 1, 0] } }, listeners: { $addToSet: "$user" } } },
      { $sort: { plays: -1, _id: 1 } },
      { $limit: 6 },
      { $lookup: { from: TrackModel.collection.name, localField: "_id", foreignField: "_id", as: "track" } },
      { $unwind: "$track" },
      { $lookup: { from: ArtistModel.collection.name, localField: "track.primaryArtist", foreignField: "_id", as: "artist" } },
      { $unwind: { path: "$artist", preserveNullAndEmptyArrays: true } },
    ]) : null,
    scope.catalog ? TrackModel.aggregate<{ _id: keyof typeof trackStatusLabels; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]) : null,
    scope.catalog ? TrackModel.aggregate<{ _id: string; count: number }>([
      { $match: { status: "PUBLISHED" } },
      { $group: { _id: "$language", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ]) : null,
    scope.catalog ? Promise.all([
      ArtistModel.countDocuments({ status: "PUBLISHED" }),
      AlbumModel.countDocuments({ status: "PUBLISHED" }),
      PlaylistModel.countDocuments({ visibility: "PUBLIC", $or: [{ moderationStatus: "ACTIVE" }, { moderationStatus: { $exists: false } }] }),
      TrackModel.countDocuments({ status: "PUBLISHED", createdAt: { $gte: currentStart } }),
      TrackModel.countDocuments({ status: "PUBLISHED", createdAt: { $gte: previousStart, $lt: currentStart } }),
    ]) : null,
    scope.accounts ? countByDay(UserModel, "createdAt", { createdAt: { $gte: new Date(Math.min(previousStart.getTime(), weeksStart.getTime())) } }) : null,
    scope.accounts ? UserModel.aggregate<{ _id: keyof typeof roleLabels; count: number }>([
      { $match: { status: "ACTIVE" } },
      { $group: { _id: "$role", count: { $sum: 1 } } },
    ]) : null,
    scope.submissions ? countByDay(SubmissionModel, "createdAt", { createdAt: { $gte: new Date(Math.min(previousStart.getTime(), weeksStart.getTime())) }, status: { $nin: ["DRAFT", "UPLOADING"] } }) : null,
    scope.submissions ? countByDay(SubmissionModel, "reviewedAt", { reviewedAt: { $gte: new Date(Math.min(previousStart.getTime(), weeksStart.getTime())) }, status: { $in: ["APPROVED", "REJECTED", "CHANGES_REQUESTED", "TAKEN_DOWN"] } }) : null,
    getAttentionQueue(scope),
    scope.submissions ? SubmissionModel.aggregate<{ _id: keyof typeof decisionLabels; count: number }>([
      { $match: { reviewedAt: { $gte: currentStart }, status: { $in: ["APPROVED", "REJECTED", "CHANGES_REQUESTED"] } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]) : null,
    scope.audit ? listAuditLogs({ page: 1, limit: 7 }) : null,
  ]);

  const dailyMap = new Map((listening ?? []).map((row) => [row._id, row]));
  const activity: DailyPoint[] | null = listening ? currentKeys.map((date) => {
    const row = dailyMap.get(date);
    return { date, plays: Number(row?.plays ?? 0), listeners: Number(row?.listeners ?? 0), minutes: Math.round(Number(row?.seconds ?? 0) / 60) };
  }) : null;
  const previousActivity = listening ? previousKeys.map((date) => dailyMap.get(date)) : [];

  const growth: WeeklyPoint[] | null = scope.accounts || scope.submissions ? Array.from({ length: weeks }, (_, index) => {
    const keys = dayKeys(today - (weeks - 1 - index) * 7 * DAY_MS, 7);
    return {
      week: keys[0],
      accounts: accountsByDay ? sumRange(accountsByDay, keys) : 0,
      submissions: submissionsByDay ? sumRange(submissionsByDay, keys) : 0,
      decisions: decisionsByDay ? sumRange(decisionsByDay, keys) : 0,
    };
  }) : null;

  const kpis: Kpi[] = [];
  if (activity) {
    const plays = activity.reduce((total, point) => total + point.plays, 0);
    const previousPlays = previousActivity.reduce((total, row) => total + Number(row?.plays ?? 0), 0);
    const seconds = currentKeys.reduce((total, key) => total + Number(dailyMap.get(key)?.seconds ?? 0), 0);
    const previousSeconds = previousActivity.reduce((total, row) => total + Number(row?.seconds ?? 0), 0);
    const listeners = Number(listenerTotals?.find((row) => row._id === true)?.listeners ?? 0);
    const previousListeners = Number(listenerTotals?.find((row) => row._id === false)?.listeners ?? 0);
    kpis.push(
      { id: "plays", label: "Qualifying plays", value: plays, previous: previousPlays, format: "number", hint: "Listens of 30 seconds or more", series: activity.map((point) => point.plays) },
      { id: "listeners", label: "Active listeners", value: listeners, previous: previousListeners, format: "number", hint: "Signed-in accounts that listened", series: activity.map((point) => point.listeners) },
      { id: "hours", label: "Listening time", value: seconds / 3_600, previous: previousSeconds / 3_600, format: "hours", hint: "Total time across qualifying plays", series: activity.map((point) => point.minutes) },
    );
  }
  if (accountsByDay) {
    kpis.push({ id: "accounts", label: "New accounts", value: sumRange(accountsByDay, currentKeys), previous: sumRange(accountsByDay, previousKeys), format: "number", hint: "Registrations in this period", series: currentKeys.map((key) => accountsByDay.get(key) ?? 0), href: "/admin/users" });
  }
  if (scope.submissions && submissionsByDay && decisionsByDay) {
    kpis.push(
      { id: "received", label: "Submissions received", value: sumRange(submissionsByDay, currentKeys), previous: sumRange(submissionsByDay, previousKeys), format: "number", hint: "Uploads that passed file checks", series: currentKeys.map((key) => submissionsByDay.get(key) ?? 0), href: "/admin/submissions" },
      { id: "decisions", label: "Review decisions", value: sumRange(decisionsByDay, currentKeys), previous: sumRange(decisionsByDay, previousKeys), format: "number", hint: "Approvals, rejections, and change requests", series: currentKeys.map((key) => decisionsByDay.get(key) ?? 0), href: "/admin/submissions" },
    );
  }

  const [publishedArtists, publishedAlbums, publicPlaylists, newTracks, previousNewTracks] = catalogTotals ?? [0, 0, 0, 0, 0];

  return {
    range: { days, start: currentStart.toISOString(), end: new Date(today).toISOString() },
    kpis: scope.listening ? kpis.filter((kpi) => kpi.id !== "received") : kpis,
    activity,
    growth,
    catalog: trackStatuses ? {
      statuses: slices(trackStatuses, trackStatusLabels),
      languages: (languages ?? []).map((row) => ({ key: row._id, label: row._id, value: Number(row.count) || 0 })),
      publishedArtists,
      publishedAlbums,
      publicPlaylists,
      newTracks,
      previousNewTracks,
    } : null,
    roles: roles ? slices(roles, roleLabels) : null,
    topTracks: topTracks ? topTracks.map((row) => ({
      id: String(row._id),
      title: row.track?.title ?? "Untitled recording",
      slug: row.track?.slug ?? "",
      status: row.track?.status ?? "PUBLISHED",
      artist: row.artist?.name ?? "Unknown artist",
      plays: Number(row.plays) || 0,
      listeners: Array.isArray(row.listeners) ? row.listeners.length : 0,
      completionRate: row.plays ? Math.round((Number(row.completed) / Number(row.plays)) * 100) : 0,
    })) : null,
    decisionMix: decisionMix ? slices(decisionMix, decisionLabels) : null,
    queue,
    audit: audit ? audit.items.map((entry) => ({
      id: entry.id,
      action: entry.action,
      summary: entry.summary,
      subjectType: entry.subjectType,
      actor: entry.actor?.name ?? null,
      createdAt: new Date(entry.createdAt).toISOString(),
    })) : null,
  };
}

export type AdminDashboard = Awaited<ReturnType<typeof getAdminDashboard>>;

/** Live counts and the oldest waiting items for every queue the role can act on. */
export async function getAttentionQueue(scope: Pick<AdminDashboardScope, "submissions" | "rights" | "creators" | "accounts">) {
  await connectToDatabase();
  const [submissionCounts, oldestSubmissions, reportCounts, oldestReports, creatorCount, oldestCreators, failedEmails] = await Promise.all([
    scope.submissions ? SubmissionModel.aggregate<{ _id: string; count: number; oldest: Date }>([
      { $match: { status: { $in: ["PENDING", "IN_REVIEW"] } } },
      { $group: { _id: "$status", count: { $sum: 1 }, oldest: { $min: "$createdAt" } } },
    ]) : null,
    scope.submissions ? SubmissionModel.find({ status: "PENDING" }).select("title artistName createdAt uploader").populate({ path: "uploader", select: "name" }).sort({ createdAt: 1, _id: 1 }).limit(3).lean() : null,
    scope.rights ? CopyrightReportModel.aggregate<{ _id: string; count: number; oldest: Date }>([
      { $match: { status: { $in: ["OPEN", "IN_REVIEW"] } } },
      { $group: { _id: "$status", count: { $sum: 1 }, oldest: { $min: "$createdAt" } } },
    ]) : null,
    scope.rights ? CopyrightReportModel.find({ status: "OPEN" }).select("+claimantName track createdAt").populate({ path: "track", select: "title" }).sort({ createdAt: 1, _id: 1 }).limit(2).lean() : null,
    scope.creators ? CreatorProfileModel.countDocuments({ status: "PENDING" }) : null,
    scope.creators ? CreatorProfileModel.find({ status: "PENDING" }).select("displayName createdAt").sort({ createdAt: 1, _id: 1 }).limit(2).lean() : null,
    scope.accounts ? Promise.all([
      NotificationModel.countDocuments({ emailState: "FAILED" }),
      CopyrightEmailOutboxModel.countDocuments({ emailState: "FAILED" }),
    ]) : null,
  ]);

  const count = (rows: Array<{ _id: string; count: number }> | null, status: string) => Number(rows?.find((row) => row._id === status)?.count ?? 0);
  const oldest = (rows: Array<{ _id: string; oldest: Date }> | null, status: string) => {
    const value = rows?.find((row) => row._id === status)?.oldest;
    return value ? new Date(value).toISOString() : null;
  };

  const items: AttentionItem[] = [];
  for (const submission of oldestSubmissions ?? []) {
    const uploader = submission.uploader as unknown as { name?: string } | null;
    const uploaderName = uploader?.name ?? "a listener";
    const detail = submission.artistName && submission.artistName !== uploader?.name ? `${submission.artistName} · submitted by ${uploaderName}` : `Submitted by ${uploaderName}`;
    items.push({ id: `submission-${String(submission._id)}`, kind: "submission", title: submission.title, detail, createdAt: submission.createdAt ? new Date(submission.createdAt).toISOString() : null, href: "/admin/submissions" });
  }
  for (const report of oldestReports ?? []) {
    const track = report.track as unknown as { title?: string } | null;
    const reportCreatedAt = (report as { createdAt?: Date }).createdAt;
    items.push({ id: `report-${String(report._id)}`, kind: "report", title: `Rights report from ${report.claimantName ?? "a claimant"}`, detail: track?.title ? `About “${track.title}”` : "No catalog track linked", createdAt: reportCreatedAt ? new Date(reportCreatedAt).toISOString() : null, href: "/admin/copyright" });
  }
  for (const profile of oldestCreators ?? []) {
    items.push({ id: `creator-${String(profile._id)}`, kind: "creator", title: profile.displayName, detail: "Creator profile awaiting verification", createdAt: profile.createdAt ? new Date(profile.createdAt).toISOString() : null, href: "/admin/creators" });
  }
  const failedTotal = failedEmails ? failedEmails[0] + failedEmails[1] : 0;
  if (failedTotal) {
    items.push({ id: "delivery-failed", kind: "delivery", title: `${failedTotal} ${failedTotal === 1 ? "email" : "emails"} failed to send`, detail: "Retry from the related review queue once SMTP is healthy", createdAt: null, href: "/admin/notifications" });
  }
  items.sort((left, right) => (left.createdAt ?? "9999").localeCompare(right.createdAt ?? "9999"));

  return {
    submissions: scope.submissions ? { pending: count(submissionCounts, "PENDING"), inReview: count(submissionCounts, "IN_REVIEW"), oldestPending: oldest(submissionCounts, "PENDING") } : null,
    rights: scope.rights ? { open: count(reportCounts, "OPEN"), inReview: count(reportCounts, "IN_REVIEW"), oldestOpen: oldest(reportCounts, "OPEN") } : null,
    creators: scope.creators ? { pending: creatorCount ?? 0 } : null,
    delivery: scope.accounts ? { failed: failedTotal } : null,
    items,
  };
}

export type AttentionQueue = Awaited<ReturnType<typeof getAttentionQueue>>;

/** Small badge counts for the administration navigation. */
export async function getAdminNavCounts(scope: Pick<AdminDashboardScope, "submissions" | "rights" | "creators" | "catalog">) {
  await connectToDatabase();
  const [submissions, reports, creators, feedback] = await Promise.all([
    scope.submissions ? SubmissionModel.countDocuments({ status: "PENDING" }) : 0,
    scope.rights ? CopyrightReportModel.countDocuments({ status: "OPEN" }) : 0,
    scope.creators ? CreatorProfileModel.countDocuments({ status: "PENDING" }) : 0,
    scope.submissions || scope.catalog ? FeedbackModel.countDocuments({ status: "OPEN" }) : 0,
  ]);
  return { submissions, reports, creators, feedback };
}
