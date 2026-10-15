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
}

const userSchema = new Schema<UserRecord>(
  {
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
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
  },
  { timestamps: true, versionKey: false },
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ "oauthAccounts.provider": 1, "oauthAccounts.providerAccountId": 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1, status: 1 });

export const UserModel: Model<UserRecord> = models.User as Model<UserRecord> ??
  model<UserRecord>("User", userSchema);
