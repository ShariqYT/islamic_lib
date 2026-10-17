import { model, models, Schema, type Model } from "mongoose";

export const userRoles = ["USER", "CREATOR", "MODERATOR", "ADMIN", "SUPER_ADMIN"] as const;
export type UserRole = (typeof userRoles)[number];

export interface OAuthAccountRecord {
  provider: "google" | "github";
  providerAccountId: string;
}

export interface UserRecord {
  email: string;
  name: string;
  /** Private R2 object key for the account avatar; never exposed in ordinary user queries. */
  avatarObjectKey?: string;
  passwordHash?: string;
  oauthAccounts?: OAuthAccountRecord[];
  role: UserRole;
  status: "ACTIVE" | "SUSPENDED" | "DELETION_PENDING" | "DELETED";
  sessionVersion: number;
  emailVerifiedAt?: Date | null;
  verificationTokenHash?: string;
  verificationCodeHash?: string;
  verificationExpiresAt?: Date;
  pendingEmail?: string;
  emailChangeTokenHash?: string;
  emailChangeExpiresAt?: Date;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: Date;
  /** Opt-in emails. The weekly digest lists new releases from followed artists. */
  emailPreferences?: { weeklyDigest: boolean };
  /** ISO week ("2026-W42") of the last digest considered, so each week is handled once. */
  digestWeek?: string | null;
}

const userSchema = new Schema<UserRecord>(
  {
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    avatarObjectKey: { type: String, trim: true, maxlength: 240, select: false },
    passwordHash: { type: String, select: false },
    oauthAccounts: {
      type: [new Schema<OAuthAccountRecord>({
        provider: { type: String, enum: ["google", "github"], required: true },
        providerAccountId: { type: String, required: true },
      }, { _id: false })],
      default: [],
    },
    role: { type: String, enum: userRoles, default: "USER", required: true },
    status: { type: String, enum: ["ACTIVE", "SUSPENDED", "DELETION_PENDING", "DELETED"], default: "ACTIVE", required: true },
    sessionVersion: { type: Number, default: 0, min: 0, required: true },
    emailVerifiedAt: { type: Date, default: null },
    verificationTokenHash: { type: String, select: false },
    verificationCodeHash: { type: String, select: false },
    verificationExpiresAt: { type: Date, select: false },
    pendingEmail: { type: String, trim: true, lowercase: true, maxlength: 254, select: false },
    emailChangeTokenHash: { type: String, select: false },
    emailChangeExpiresAt: { type: Date, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
    emailPreferences: {
      weeklyDigest: { type: Boolean, default: false },
    },
    digestWeek: { type: String, default: null, maxlength: 10 },
  },
  { timestamps: true, versionKey: false },
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ "oauthAccounts.provider": 1, "oauthAccounts.providerAccountId": 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1, status: 1 });
userSchema.index({ "emailPreferences.weeklyDigest": 1, digestWeek: 1 });

export const UserModel: Model<UserRecord> = models.User as Model<UserRecord> ??
  model<UserRecord>("User", userSchema);
