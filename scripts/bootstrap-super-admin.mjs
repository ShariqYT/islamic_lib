import mongoose from "mongoose";
import pkg from "@next/env";
const { loadEnvConfig } = pkg;

loadEnvConfig(process.cwd());

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error("Usage: pnpm bootstrap:super-admin -- verified-user@example.com");
}
if (process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL?.trim().toLowerCase() !== email) {
  throw new Error("Set BOOTSTRAP_SUPER_ADMIN_EMAIL to the exact account email before bootstrapping.");
}
if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5_000, bufferCommands: false });
const users = mongoose.connection.collection("users");
const settings = mongoose.connection.collection("systemsettings");
const auditLogs = mongoose.connection.collection("auditlogs");
const session = await mongoose.startSession();

try {
  await session.withTransaction(async () => {
    const designated = await settings.findOne({ _id: "super-admin-bootstrap" }, { session });
    if (designated) throw new Error("Initial super-admin access has already been bootstrapped.");

    const existingAdmin = await users.findOne({ role: "SUPER_ADMIN", status: "ACTIVE" }, { session, projection: { _id: 1 } });
    if (existingAdmin) throw new Error("An active super admin already exists.");

    const user = await users.findOne({ email, role: "USER", status: "ACTIVE", emailVerifiedAt: { $type: "date" } }, { session, projection: { _id: 1 } });
    if (!user) throw new Error("No active, verified USER account matches that email.");

    const now = new Date();
    await settings.insertOne({ _id: "super-admin-bootstrap", superAdminId: user._id, createdAt: now }, { session });
    const updated = await users.updateOne(
      { _id: user._id, role: "USER", status: "ACTIVE", emailVerifiedAt: { $type: "date" } },
      { $set: { role: "SUPER_ADMIN" }, $inc: { sessionVersion: 1 } },
      { session },
    );
    if (updated.modifiedCount !== 1) throw new Error("The user account changed during bootstrap.");

    await auditLogs.insertOne({
      actor: user._id,
      action: "USER_ROLE_CHANGED",
      subjectType: "User",
      subjectId: user._id,
      summary: "Initial super-admin access was bootstrapped.",
      createdAt: now,
    }, { session });
  });
  process.stdout.write(`Bootstrapped ${email} as the initial SUPER_ADMIN. Sign in again to refresh the session.\n`);
} finally {
  await session.endSession();
  await mongoose.disconnect();
}
