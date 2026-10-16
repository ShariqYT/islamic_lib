import "server-only";
import mongoose, { Types } from "mongoose";
import { connectToDatabase } from "@/lib/db/connect";
import { FeedbackModel } from "@/models/feedback";
import { AuditLogModel } from "@/models/audit-log";
import { NotificationModel } from "@/models/notification";
import { feedbackKindLabels, feedbackStatuses, type FeedbackKind, type FeedbackStatus } from "@/lib/feedback/kinds";
import type { FeedbackInput } from "@/lib/validation/feedback";

export async function createFeedback(input: FeedbackInput & { userId?: string | null }) {
  await connectToDatabase();
  const record = await FeedbackModel.create({
    user: input.userId && Types.ObjectId.isValid(input.userId) ? new Types.ObjectId(input.userId) : null,
    email: input.userId ? undefined : input.email,
    kind: input.kind,
    target: input.target,
    message: input.message,
    suggestion: input.suggestion,
    pageUrl: input.pageUrl?.startsWith("/") ? input.pageUrl : undefined,
  });
  return { id: record._id.toString() };
}

export type FeedbackItem = {
  id: string;
  kind: FeedbackKind;
  kindLabel: string;
  target: { type: "verse" | "tafsir" | "track" | "page"; ref: string; label: string };
  message: string;
  suggestion: string | null;
  status: FeedbackStatus;
  adminNote: string | null;
  reporter: { name: string; email: string } | null;
  guestEmail: string | null;
  reviewer: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

export async function listFeedback(input: { status: FeedbackStatus; kind?: FeedbackKind; page: number; limit: number }) {
  await connectToDatabase();
  const filter: Record<string, unknown> = { status: input.status, ...(input.kind ? { kind: input.kind } : {}) };
  const [rows, total, statusRows] = await Promise.all([
    FeedbackModel.find(filter)
      .sort({ createdAt: input.status === "OPEN" ? 1 : -1, _id: 1 })
      .skip((input.page - 1) * input.limit)
      .limit(input.limit)
      .populate("user", "name email")
      .populate("reviewer", "name")
      .lean(),
    FeedbackModel.countDocuments(filter),
    FeedbackModel.aggregate<{ _id: FeedbackStatus; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
  ]);
  const counts = Object.fromEntries(feedbackStatuses.map((status) => [status, Number(statusRows.find((row) => row._id === status)?.count ?? 0)])) as Record<FeedbackStatus, number>;
  const items: FeedbackItem[] = rows.map((row) => {
    const reporter = row.user as unknown as { name?: string; email?: string } | null;
    const reviewer = row.reviewer as unknown as { name?: string } | null;
    return {
      id: row._id.toString(),
      kind: row.kind,
      kindLabel: feedbackKindLabels[row.kind],
      target: row.target,
      message: row.message,
      suggestion: row.suggestion ?? null,
      status: row.status,
      adminNote: row.adminNote ?? null,
      reporter: reporter ? { name: reporter.name ?? "", email: reporter.email ?? "" } : null,
      guestEmail: row.email ?? null,
      reviewer: reviewer?.name ?? null,
      createdAt: new Date(row.createdAt ?? Date.now()).toISOString(),
      reviewedAt: row.reviewedAt ? new Date(row.reviewedAt).toISOString() : null,
    };
  });
  return { items, total, pages: Math.max(1, Math.ceil(total / input.limit)), page: input.page, counts };
}

export async function countOpenFeedback() {
  await connectToDatabase();
  return FeedbackModel.countDocuments({ status: "OPEN" });
}

/**
 * Moves a report through review. Resolving or dismissing a signed-in listener's report sends them a
 * notification with the reviewer's note; every change is audited.
 */
export async function updateFeedback(input: { id: string; actorId: string; status: FeedbackStatus; adminNote?: string }) {
  if (!Types.ObjectId.isValid(input.id)) return null;
  await connectToDatabase();
  const id = new Types.ObjectId(input.id);
  const actor = new Types.ObjectId(input.actorId);
  const session = await mongoose.startSession();
  let updated: { status: FeedbackStatus } | null = null;
  try {
    await session.withTransaction(async () => {
      const current = await FeedbackModel.findById(id).select("user kind target status").session(session).lean();
      if (!current) return;
      const finished = input.status === "RESOLVED" || input.status === "DISMISSED";
      await FeedbackModel.updateOne({ _id: id }, {
        $set: {
          status: input.status,
          reviewer: actor,
          ...(input.adminNote !== undefined ? { adminNote: input.adminNote } : {}),
          reviewedAt: finished ? new Date() : null,
        },
      }, { session });
      await AuditLogModel.create([{
        actor,
        action: "FEEDBACK_REVIEWED",
        subjectType: "Feedback",
        subjectId: id,
        summary: `Feedback on ${current.target.label} (${feedbackKindLabels[current.kind]}) marked ${input.status.toLowerCase().replace("_", " ")}.`,
      }], { session });
      if (finished && current.user && current.status !== input.status) {
        await NotificationModel.create([{
          user: current.user,
          kind: "SYSTEM",
          title: input.status === "RESOLVED" ? "Thank you — your correction was applied" : "Your report was reviewed",
          body: `${current.target.label}: ${input.adminNote?.trim() || (input.status === "RESOLVED" ? "Our team reviewed your report and corrected it." : "Our team reviewed your report and found no change was needed.")}`.slice(0, 2_000),
          dedupeKey: `feedback:${id.toString()}:${input.status}`,
        }], { session });
      }
      updated = { status: input.status };
    });
  } finally {
    await session.endSession();
  }
  return updated;
}
