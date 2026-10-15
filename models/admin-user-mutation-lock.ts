import "server-only";
import { model, models, Schema, type Model, type ClientSession } from "mongoose";

interface AdminUserMutationLockRecord {
  _id: string;
  revision: number;
}

const adminUserMutationLockSchema = new Schema<AdminUserMutationLockRecord>(
  {
    _id: { type: String, required: true },
    revision: { type: Number, min: 0, default: 0, required: true },
  },
  { versionKey: false, timestamps: false, collection: "adminUserMutationLocks" },
);

const AdminUserMutationLockModel: Model<AdminUserMutationLockRecord> =
  models.AdminUserMutationLock as Model<AdminUserMutationLockRecord> ??
  model<AdminUserMutationLockRecord>("AdminUserMutationLock", adminUserMutationLockSchema);

const userSecurityLockId = "user-security";

export async function ensureAdminUserMutationLock() {
  try {
    await AdminUserMutationLockModel.updateOne(
      { _id: userSecurityLockId },
      { $setOnInsert: { revision: 0 } },
      { upsert: true },
    );
  } catch (error) {
    // A concurrent first request can win the singleton upsert. Continue only
    // after confirming that its lock document now exists.
    if ((error as { code?: number }).code !== 11000) throw error;
    const exists = await AdminUserMutationLockModel.exists({ _id: userSecurityLockId });
    if (!exists) throw error;
  }
}

export async function acquireAdminUserMutationLock(session: ClientSession) {
  const lock = await AdminUserMutationLockModel.findOneAndUpdate(
    { _id: userSecurityLockId },
    { $inc: { revision: 1 } },
    { session, returnDocument: "after" },
  );
  if (!lock) throw new Error("The user-management transaction lock is unavailable.");
}
