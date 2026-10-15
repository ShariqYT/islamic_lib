import "server-only";
import mongoose, { Types } from "mongoose";
import { AuditLogModel } from "@/models/audit-log";
import { UserModel, type UserRole } from "@/models/user";
import { connectToDatabase } from "@/lib/db/connect";
import { escapeRegex } from "@/lib/validation/catalog";
import { acquireAdminUserMutationLock, ensureAdminUserMutationLock } from "@/models/admin-user-mutation-lock";
import { canManageUserRole, wouldRemoveLastActiveSuperAdmin } from "@/lib/admin/users/rules";
import type { adminUserUpdateSchema } from "@/lib/validation/admin-user";
import type { z } from "zod";

export class AdminUserError extends Error {
  constructor(readonly status: 400 | 403 | 404 | 409, message: string) {
    super(message);
    this.name = "AdminUserError";
  }
}

type UserChanges = z.infer<typeof adminUserUpdateSchema>;

export async function listAdminUsers(input: {
  page: number;
  limit: number;
  query?: string;
  status: "ALL" | "ACTIVE" | "SUSPENDED";
  role?: UserRole;
}) {
  await connectToDatabase();
  const filter: Record<string, unknown> = {
    status: input.status === "ALL" ? { $in: ["ACTIVE", "SUSPENDED"] } : input.status,
    ...(input.role ? { role: input.role } : {}),
  };
  if (input.query) {
    const query = new RegExp(escapeRegex(input.query), "i");
    filter.$or = [{ name: query }, { email: query }];
  }
  const [items, total] = await Promise.all([
    UserModel.find(filter).select("name email role status createdAt updatedAt")
      .sort({ createdAt: -1, _id: -1 })
      .skip((input.page - 1) * input.limit)
      .limit(input.limit)
      .lean(),
    UserModel.countDocuments(filter),
  ]);
  return {
    items: items.map((user) => {
      const item = user as typeof user & { createdAt: Date };
      return {
        id: String(item._id),
        name: item.name,
        email: item.email,
        role: item.role,
        status: item.status as "ACTIVE" | "SUSPENDED",
        createdAt: item.createdAt.toISOString(),
      };
    }),
    page: input.page,
    limit: input.limit,
    total,
    pages: Math.max(1, Math.ceil(total / input.limit)),
  };
}

export async function updateAdminUser(input: {
  actorId: string;
  actorRole: UserRole;
  userId: string;
  changes: UserChanges;
}) {
  if (input.changes.role !== undefined && input.actorRole !== "SUPER_ADMIN") {
    throw new AdminUserError(403, "Only a super administrator can change account roles.");
  }
  if (!Types.ObjectId.isValid(input.userId) || !Types.ObjectId.isValid(input.actorId)) {
    throw new AdminUserError(400, "A valid account is required.");
  }

  await connectToDatabase();
  await ensureAdminUserMutationLock();
  const targetId = new Types.ObjectId(input.userId);
  const actorId = new Types.ObjectId(input.actorId);
  const session = await mongoose.startSession();
  let result: { changed: boolean; role: UserRole; status: "ACTIVE" | "SUSPENDED" } | null = null;

  try {
    await session.withTransaction(async () => {
      await acquireAdminUserMutationLock(session);
      const target = await UserModel.findOne({ _id: targetId, status: { $in: ["ACTIVE", "SUSPENDED"] } })
        .select("role status")
        .session(session)
        .lean();
      if (!target) throw new AdminUserError(404, "This manageable account could not be found.");
      if (target.status !== "ACTIVE" && target.status !== "SUSPENDED") throw new AdminUserError(404, "This manageable account could not be found.");
      if (targetId.equals(actorId)) throw new AdminUserError(409, "You cannot change your own role or suspend your own account.");
      if (!canManageUserRole(input.actorRole, target.role)) {
        throw new AdminUserError(403, "Only a super administrator can manage another administrator account.");
      }

      const role = input.changes.role ?? target.role;
      const status = input.changes.status ?? target.status;
      if (role === target.role && status === target.status) {
        result = { changed: false, role: target.role, status: target.status };
        return;
      }

      if (target.role === "SUPER_ADMIN" && target.status === "ACTIVE" && (role !== "SUPER_ADMIN" || status !== "ACTIVE")) {
        const otherActiveSuperAdmins = await UserModel.countDocuments({
          _id: { $ne: targetId },
          role: "SUPER_ADMIN",
          status: "ACTIVE",
        }).session(session);
        if (wouldRemoveLastActiveSuperAdmin({
          currentRole: target.role,
          currentStatus: target.status,
          nextRole: role,
          nextStatus: status,
          otherActiveSuperAdminCount: otherActiveSuperAdmins,
        })) throw new AdminUserError(409, "The last active super administrator cannot be demoted or suspended.");
      }

      const updated = await UserModel.updateOne(
        { _id: targetId, role: target.role, status: target.status },
        { $set: { role, status }, $inc: { sessionVersion: 1 } },
        { session },
      );
      if (!updated.matchedCount) throw new AdminUserError(409, "This account changed during the update. Reload and retry.");

      const auditEntries = [];
      if (role !== target.role) auditEntries.push({
        actor: actorId,
        action: "USER_ROLE_CHANGED" as const,
        subjectType: "User",
        subjectId: targetId,
        summary: `Account role changed from ${target.role} to ${role}.`,
      });
      if (status !== target.status) auditEntries.push({
        actor: actorId,
        action: status === "SUSPENDED" ? "USER_SUSPENDED" as const : "USER_RESTORED" as const,
        subjectType: "User",
        subjectId: targetId,
        summary: status === "SUSPENDED" ? "Account access suspended." : "Account access restored.",
      });
      await AuditLogModel.create(auditEntries, { session });
      result = { changed: true, role, status };
    });
  } finally {
    await session.endSession();
  }

  if (!result) throw new AdminUserError(409, "The account could not be updated.");
  return result;
}

/** Account totals for the user management header. */
export async function getAdminUserSummary() {
  await connectToDatabase();
  const rows = await UserModel.aggregate<{ _id: { status: string; role: UserRole }; count: number }>([
    { $match: { status: { $in: ["ACTIVE", "SUSPENDED"] } } },
    { $group: { _id: { status: "$status", role: "$role" }, count: { $sum: 1 } } },
  ]);
  const sum = (predicate: (row: (typeof rows)[number]) => boolean) => rows.filter(predicate).reduce((total, row) => total + Number(row.count), 0);
  return {
    total: sum(() => true),
    active: sum((row) => row._id.status === "ACTIVE"),
    suspended: sum((row) => row._id.status === "SUSPENDED"),
    staff: sum((row) => row._id.status === "ACTIVE" && ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(row._id.role)),
    creators: sum((row) => row._id.status === "ACTIVE" && row._id.role === "CREATOR"),
  };
}
