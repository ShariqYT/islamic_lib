import "server-only";
import { AuditLogModel, auditActions } from "@/models/audit-log";
import { connectToDatabase } from "@/lib/db/connect";
import { escapeRegex } from "@/lib/validation/catalog";

export async function listAuditLogs(input: { page: number; limit: number; action?: string; subjectType?: string }) {
  await connectToDatabase();
  const filter: Record<string, unknown> = {};
  if (input.action && auditActions.includes(input.action as (typeof auditActions)[number])) filter.action = input.action;
  if (input.subjectType) filter.subjectType = new RegExp(escapeRegex(input.subjectType), "i");
  const [items, total] = await Promise.all([
    AuditLogModel.find(filter).select("actor action subjectType subjectId summary createdAt")
      .populate({ path: "actor", select: "name email" })
      .sort({ createdAt: -1, _id: -1 }).skip((input.page - 1) * input.limit).limit(input.limit).lean(),
    AuditLogModel.countDocuments(filter),
  ]);
  return {
    items: items.map((entry) => {
      const actor = entry.actor as unknown as { _id?: unknown; name?: unknown; email?: unknown } | null | undefined;
      return ({
      id: entry._id.toString(),
      action: entry.action,
      subjectType: entry.subjectType,
      subjectId: entry.subjectId?.toString() ?? null,
      summary: entry.summary,
      createdAt: entry.createdAt ?? new Date(0),
      actor: actor && typeof actor === "object" && "_id" in actor
        ? { name: String(actor.name), email: String(actor.email) }
        : null,
    });}),
    page: input.page,
    limit: input.limit,
    total,
    pages: Math.ceil(total / input.limit),
  };
}
